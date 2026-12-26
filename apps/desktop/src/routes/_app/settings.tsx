import { useMutation, useSuspenseQueries, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { open, save } from "@tauri-apps/plugin-dialog";
import { Download, Printer, Upload } from "lucide-react";
import { toast } from "sonner";
import { commands } from "@/bindings";
import { ConfirmButton } from "@/components/ConfirmButton";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { version } from "@/features/changelog/lib/version";
import { AnnouncementCard } from "@/features/hall/components/AnnouncementCard";
import { canAnnounce } from "@/features/hall/lib/announce";
import { NetworkCard } from "@/features/settings/components/NetworkCard";
import { OptionSelect } from "@/components/OptionSelect";
import { sheetFormatLabels } from "@/features/print/lib/sheetFormat";
import { useSheetFormat } from "@/features/print/hooks/useSheetFormat";
import { hideablePages, type HideablePage } from "@/features/settings/lib/pages";
import { useHiddenPages } from "@/features/settings/hooks/useHiddenPages";
import { themeLabels, useThemeChoice } from "@/hooks/useTheme";
import { TournamentForm } from "@/features/settings/components/TournamentForm";
import { impactOf } from "@/features/matches/lib/impact";
import {
  divisionsQuery,
  finishedMatchesQuery,
  individualPlayersQuery,
  openMatchesQuery,
  playersQuery,
  tournamentQuery,
} from "@/queries";

export const Route = createFileRoute("/_app/settings")({
  staticData: { title: "Einstellungen" },
  loader: ({ context: { queryClient } }) =>
    Promise.all([queryClient.query(playersQuery), queryClient.query(finishedMatchesQuery)]),
  component: SettingsPage,
});

function SettingsPage() {
  const { data: tournament } = useSuspenseQuery(tournamentQuery);
  const [{ data: players }, { data: divisions }, { data: waiting }, { data: finished }] = useSuspenseQueries({
    queries: [individualPlayersQuery, divisionsQuery, openMatchesQuery, finishedMatchesQuery],
  });
  const impact = impactOf([...waiting, ...finished]);
  const inventory = `${players.length} Spieler, ${divisions.length} Spielklassen und ${impact.matches} Spiele (${impact.played} mit Ergebnis, ${impact.running} laufend am Tisch)`;
  const wipe = useMutation({
    mutationFn: () => commands.truncateAllTables(),
    onSuccess: () => toast.success("Alle Daten wurden gelöscht"),
  });
  const next = useMutation({
    mutationFn: () => commands.startNextTournament(),
    onSuccess: () => toast.success("Bereit fürs nächste Turnier: Spielklassen und Einstellungen sind geblieben"),
  });
  const backup = useMutation({
    mutationFn: async () => {
      const date = new Date().toISOString().slice(0, 10);
      const path = await save({ defaultPath: `turnier-tt-${date}.sqlite`, filters: [sqliteFilter] });
      if (!path) return false;
      await commands.backupDatabase(path);
      return true;
    },
    onSuccess: (saved) => saved && toast.success("Sicherung gespeichert"),
  });
  const restore = useMutation({
    mutationFn: async () => {
      const path = await open({ filters: [sqliteFilter], defaultPath: await commands.autoBackupDir() });
      if (!path) return false;
      await commands.restoreDatabase(path);
      return true;
    },
    onSuccess: (restored) => restored && toast.success("Sicherung wiederhergestellt"),
  });

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader title="Einstellungen" />
      <TournamentForm key={tournament.uuid} tournament={tournament} />
      <PrintCard />
      {canAnnounce && <AnnouncementCard />}
      <ThemeCard />
      <PagesCard />
      <NetworkCard />
      <Card>
        <CardHeader>
          <CardTitle>Sicherung</CardTitle>
          <CardDescription>
            Das ganze Turnier in einer Datei, z. B. auf einem USB-Stick oder zum Umziehen auf einen anderen Rechner.
            Zusätzlich sichert Turnier-TT alle 5 Minuten von selbst, wenn sich etwas geändert hat, und behält die
            letzten 12. Wiederherstellen öffnet deren Ordner.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex gap-2">
          <Button variant="outline" disabled={backup.isPending} onClick={() => backup.mutate()}>
            <Download />
            Sichern…
          </Button>
          <ConfirmButton
            variant="outline"
            title="Sicherung wiederherstellen?"
            description={`Alle Daten dieses Turniers werden durch die Sicherung ersetzt: Ergebnisse und Änderungen seit der Sicherung gehen verloren. Aktuell: ${inventory}.`}
            confirmLabel="Datei wählen"
            disabled={restore.isPending}
            onConfirm={() => restore.mutate()}
          >
            <Upload />
            Wiederherstellen…
          </ConfirmButton>
        </CardContent>
      </Card>
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle>Neu anfangen</CardTitle>
          <CardDescription>
            Fürs nächste Jahr die Spielklassen und Einstellungen behalten, oder alle Daten dieses Turniers löschen.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <ConfirmButton
            variant="outline"
            title="Nächstes Turnier vorbereiten?"
            description={`Spielklassen und Einstellungen bleiben. Gelöscht werden die Spieler, Gruppen und Spiele: ${inventory}. Das lässt sich nicht rückgängig machen – vorher eine Sicherung speichern.`}
            confirmLabel="Spieler und Spiele löschen"
            onConfirm={() => next.mutate()}
          >
            Nächstes Turnier vorbereiten
          </ConfirmButton>
          <ConfirmButton
            title="Wirklich alle Daten löschen?"
            description={`Gelöscht werden ${inventory}. Das lässt sich nicht rückgängig machen – vorher eine Sicherung speichern.`}
            confirmLabel="Alles löschen"
            onConfirm={() => wipe.mutate()}
          >
            Alle Daten löschen
          </ConfirmButton>
        </CardContent>
      </Card>
      <p className="text-center text-xs text-muted-foreground">
        Turnier-TT {version} ·{" "}
        <Link to="/changelog" className="underline underline-offset-2 hover:text-foreground">
          Neuigkeiten
        </Link>
      </p>
    </div>
  );
}

function PrintCard() {
  const [format, setFormat] = useSheetFormat();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Druck</CardTitle>
        <CardDescription>
          Format der Schiedsrichterzettel auf diesem Rechner. Die Druckvorschau zeigt alles, was Turnier-TT druckt.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        <OptionSelect options={sheetFormatLabels} value={format} onValueChange={setFormat} aria-label="Zettelformat" />
        <Button
          variant="outline"
          onClick={() => commands.createWindow("/print-preview", "print-preview", "Druckvorschau")}
        >
          <Printer />
          Druckvorschau
        </Button>
      </CardContent>
    </Card>
  );
}

const sqliteFilter = { name: "Turnier-TT-Sicherung", extensions: ["sqlite"] };

function ThemeCard() {
  const [theme, setTheme] = useThemeChoice();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Aussehen</CardTitle>
        <CardDescription>Gilt für diesen Rechner. Gedrucktes und die Hallenanzeige bleiben hell.</CardDescription>
        <CardAction>
          <OptionSelect options={themeLabels} value={theme} onValueChange={setTheme} aria-label="Aussehen" />
        </CardAction>
      </CardHeader>
    </Card>
  );
}

function PagesCard() {
  const [hidden, toggle] = useHiddenPages();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Seiten in der Leiste</CardTitle>
        <CardDescription>
          Was dieser Rechner links zeigt, etwa an der Kasse nur Spieler und Kasse. Ausgeblendete Seiten findest du
          weiter über die Suche (Strg+K).
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-2">
        {Object.entries(hideablePages).map(([page, label]) => (
          <Field key={page} orientation="horizontal">
            <Switch
              id={`page-${page}`}
              checked={!hidden.has(page)}
              onCheckedChange={(checked) => toggle(page as HideablePage, !checked)}
            />
            <FieldLabel htmlFor={`page-${page}`} className="font-normal">
              {label}
            </FieldLabel>
          </Field>
        ))}
      </CardContent>
    </Card>
  );
}
