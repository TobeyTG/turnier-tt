import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { MonitorPlay } from "lucide-react";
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
