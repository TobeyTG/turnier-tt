import { useMutation, useSuspenseQueries, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { open, save } from "@tauri-apps/plugin-dialog";
import { Download, Upload } from "lucide-react";
import { toast } from "sonner";
import { commands } from "@/bindings";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Button } from "@/components/ui/button";
import { confirm } from "@/utils/confirm";
import { impactOf } from "@/features/matches/lib/impact";
import { useLiveProblem } from "@/features/settings/hooks/useLiveProblem";
import { SettingsSection } from "@/features/settings/components/SettingsSection";
import {
  divisionsQuery,
  finishedMatchesQuery,
  individualPlayersQuery,
  networkQuery,
  openMatchesQuery,
  playersQuery,
  tournamentQuery,
} from "@/queries";

export const Route = createFileRoute("/_app/settings/data")({
  staticData: { title: "Daten" },
  loader: ({ context: { queryClient } }) =>
    Promise.all([queryClient.query(playersQuery), queryClient.query(finishedMatchesQuery)]),
  component: DataSettings,
});

const sqliteFilter = { name: "Turnier-TT-Sicherung", extensions: ["sqlite"] };

function DataSettings() {
  const { data: host } = useSuspenseQuery({ ...networkQuery, select: (network) => network.host });
  if (host)
    return (
      <p className="text-sm text-muted-foreground">
        Die Daten liegen auf dem Hauptrechner {host}. Sichern, wiederherstellen und löschen geht nur dort.
      </p>
    );
  return <OwnData />;
}

function OwnData() {
  const [{ data: players }, { data: divisions }, { data: waiting }, { data: finished }] = useSuspenseQueries({
    queries: [individualPlayersQuery, divisionsQuery, openMatchesQuery, finishedMatchesQuery],
  });
  const impact = impactOf([...waiting, ...finished]);
  const matches = `${impact.matches} Spiele (${impact.played} mit Ergebnis, ${impact.running} laufend am Tisch)`;
  const inventory = `${players.length} Spieler, ${divisions.length} Spielklassen und ${matches}`;
  const { data: live } = useSuspenseQuery({ ...tournamentQuery, select: (t) => t.sync_data });
  const liveProblem = useLiveProblem();
  const wipe = useMutation({
    mutationFn: () => commands.truncateAllTables(),
    onSuccess: () => toast.success("Alle Daten wurden gelöscht"),
  });
  const next = useMutation({
    mutationFn: () => commands.startNextTournament(),
    onSuccess: (complete) => {
      if (!complete)
        toast.warning("Turnier-TT Live hat die letzten Änderungen nicht bekommen", {
          description:
            "Auf der Seite des alten Turniers können Ergebnisse fehlen, und Handys nehmen dort vielleicht noch welche an.",
          duration: 15_000,
        });
      toast.success("Bereit fürs nächste Turnier: Spielklassen und Einstellungen sind geblieben");
    },
  });
  const backup = useMutation({
    mutationFn: async () => {
      // Swedish time is ISO, but local: 2026-12-27 14:30:05
      const now = new Date().toLocaleString("sv-SE").slice(0, 16).replace(/[ :]/g, "-");
      const path = await save({ defaultPath: `turnier-tt-${now}.sqlite`, filters: [sqliteFilter] });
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
      if (await commands.restoreDatabase(path, false)) return true;
      const sure = await confirm({
        title: "Ohne Sicherung wiederherstellen?",
        description:
          "Der jetzige Stand lässt sich nicht sichern, vielleicht ist die Festplatte voll. Bisher ist nichts ersetzt. Machst du weiter, geht er verloren.",
        confirmLabel: "Trotzdem wiederherstellen",
      });
      return sure && commands.restoreDatabase(path, true);
    },
    onSuccess: async (restored) => {
      if (!restored) return;
      toast.success("Sicherung wiederhergestellt");
      if (!live && (await commands.getTournament()).sync_data)
        toast.info("Die Live-Übertragung läuft jetzt", {
          description: "Beim Sichern war sie an. Beenden kannst du sie im Reiter Live.",
          duration: 15_000,
        });
    },
  });

  return (
    <div>
      <SettingsSection
        title="Sicherung"
        description="Das ganze Turnier in einer Datei, z. B. auf einem USB-Stick oder zum Umziehen auf einen anderen Rechner."
      >
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={backup.isPending} onClick={() => backup.mutate()}>
            <Download />
            Sichern…
          </Button>
          <ConfirmButton
            variant="outline"
            title="Sicherung wiederherstellen?"
            description={`Alle Daten dieses Turniers werden durch die Sicherung ersetzt: Ergebnisse und Änderungen seit der Sicherung gehen verloren. Aktuell: ${inventory}. Turnier-TT sichert diesen Stand vorher von selbst.${live ? " Die Seite auf Turnier-TT Live zeigt danach die Sicherung, und Spieler müssen sich dort für Nachrichten neu anmelden." : ""} Gehört die Sicherung zu einem anderen Turnier, verschwindet die Seite des jetzigen von Turnier-TT Live.`}
            confirmLabel="Datei wählen"
            disabled={restore.isPending}
            onConfirm={() => restore.mutate()}
          >
            <Upload />
            Wiederherstellen…
          </ConfirmButton>
        </div>
        <p className="text-muted-foreground">
          Zusätzlich sichert Turnier-TT alle 5 Minuten von selbst, wenn sich etwas geändert hat, und behält die letzten
          12. Wiederherstellen öffnet deren Ordner.
        </p>
      </SettingsSection>
      <SettingsSection
        title="Nächstes Turnier"
        description="Fürs nächste Jahr: Spielklassen und Einstellungen bleiben, Spieler und Spiele gehen."
      >
        <div>
          <ConfirmButton
            variant="outline"
            title="Nächstes Turnier vorbereiten?"
            description={`Spielklassen und Einstellungen bleiben. Gelöscht werden ${players.length} Spieler und ${matches}, dazu alle Gruppen, Endrunden und Trostrunden.${live ? " Die Live-Übertragung endet, das alte Turnier bleibt im Internet stehen." : ""}${liveProblem ? " Gerade kommt dort aber nichts an: Was noch fehlt, fehlt dann für immer." : ""} Turnier-TT sichert den Stand vorher noch einmal von selbst.`}
            confirmLabel="Spieler und Spiele löschen"
            disabled={next.isPending}
            onConfirm={() => next.mutate()}
          >
            Nächstes Turnier vorbereiten
          </ConfirmButton>
        </div>
      </SettingsSection>
      <SettingsSection
        title="Alles löschen"
        description="Leert Turnier-TT ganz: Spieler, Spielklassen, Spiele und die Angaben zum Turnier."
      >
        <div>
          <ConfirmButton
            title="Wirklich alle Daten löschen?"
            description={`Gelöscht werden ${inventory}, dazu die Seite des Turniers auf Turnier-TT Live (ohne Internet, sobald wieder welches da ist). Turnier-TT sichert den Stand vorher noch einmal von selbst.`}
            confirmLabel="Alles löschen"
            disabled={wipe.isPending}
            onConfirm={() => wipe.mutate()}
          >
            Alle Daten löschen
          </ConfirmButton>
        </div>
      </SettingsSection>
    </div>
  );
}
