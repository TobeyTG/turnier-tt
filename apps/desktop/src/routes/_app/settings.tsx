import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { open, save } from "@tauri-apps/plugin-dialog";
import { Download, MonitorPlay, Upload } from "lucide-react";
import { toast } from "sonner";
import { commands } from "@/bindings";
import { ConfirmButton } from "@/components/ConfirmButton";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TournamentForm } from "@/features/settings/TournamentForm";
import { tournamentQuery } from "@/queries";

export const Route = createFileRoute("/_app/settings")({
  staticData: { title: "Einstellungen" },
  component: SettingsPage,
});

function SettingsPage() {
  const { data: tournament } = useSuspenseQuery(tournamentQuery);
  const wipe = useMutation({
    mutationFn: () => commands.truncateAllTables(),
    onSuccess: () => toast.success("Alle Daten wurden gelöscht"),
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
      const path = await open({ filters: [sqliteFilter] });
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
      <Card>
        <CardHeader>
          <CardTitle>Zweiter Bildschirm</CardTitle>
          <CardDescription>Gruppen und KO-Bäume im Wechsel, z. B. für einen Beamer in der Halle.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant="outline"
            onClick={() => commands.createWindow("/display", "results", "Ergebnisse Turnier-TT")}
          >
            <MonitorPlay />
            Anzeige öffnen
          </Button>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Sicherung</CardTitle>
          <CardDescription>
            Das ganze Turnier in einer Datei, z. B. auf einem USB-Stick oder zum Umziehen auf einen anderen Rechner.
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
            description="Alle Daten dieses Turniers werden durch die Sicherung ersetzt."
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
          <CardTitle>Alle Daten löschen</CardTitle>
          <CardDescription>Spieler, Spielklassen, Gruppen und Ergebnisse dieses Turniers.</CardDescription>
        </CardHeader>
        <CardContent>
          <ConfirmButton
            title="Wirklich alle Daten löschen?"
            description="Das lässt sich nicht rückgängig machen."
            confirmLabel="Alles löschen"
            onConfirm={() => wipe.mutate()}
          >
            Alle Daten löschen
          </ConfirmButton>
        </CardContent>
      </Card>
    </div>
  );
}

const sqliteFilter = { name: "Turnier-TT-Sicherung", extensions: ["sqlite"] };
