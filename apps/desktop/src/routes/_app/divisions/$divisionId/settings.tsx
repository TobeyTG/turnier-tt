import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { commands } from "@/bindings";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { DivisionForm } from "@/features/divisions/components/DivisionForm";
import { labelOf, systems, withGroups } from "@/features/divisions/lib/labels";
import { formValuesOf, toDivision } from "@/features/divisions/lib/schema";
import { useDeleteDivision } from "@/features/divisions/hooks/useDeleteDivision";
import { impactOf, impactText } from "@/features/matches/lib/impact";
import { divisionMatchesQuery, divisionQuery, groupsQuery } from "@/queries";
import { confirm } from "@/utils/confirm";

export const Route = createFileRoute("/_app/divisions/$divisionId/settings")({
  staticData: { title: "Einstellungen" },
  loader: ({ context: { queryClient }, params: { divisionId } }) =>
    Promise.all([queryClient.query(divisionMatchesQuery(divisionId)), queryClient.query(groupsQuery(divisionId))]),
  component: DivisionSettings,
});

function DivisionSettings() {
  const { divisionId } = Route.useParams();
  const { data: division } = useSuspenseQuery(divisionQuery(divisionId));
  const { data: matches } = useSuspenseQuery(divisionMatchesQuery(divisionId));
  const { data: groups } = useSuspenseQuery(groupsQuery(divisionId));
  const impact = impactText(impactOf(matches));
  const remove = useDeleteDivision();

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <DivisionForm
        key={division.id}
        defaultValues={formValuesOf(division)}
        followUp={division.carry_over_from != null}
        submitLabel="Änderungen speichern"
        onSubmit={async (values) => {
          const switches = values.system !== division.system;
          const keepsGroups = withGroups(values.system) && withGroups(division.system);
          const ko = matches.filter((m) => m.match.match_type === "ko");
          const lost = keepsGroups ? ko : matches;
          if (
            switches &&
            (lost.length > 0 || (!keepsGroups && groups.length > 0)) &&
            !(await confirm({
              title: `Auf „${labelOf(systems, values.system)}“ umstellen?`,
              description: keepsGroups
                ? `Die Gruppen bleiben, der KO-Baum wird gelöscht. ${impactText(impactOf(ko))}`
                : `Die Spielsysteme passen nicht zusammen${groups.length > 0 ? ", deshalb verschwinden auch die Gruppen dieser Klasse" : ""}. ${impact}`,
              confirmLabel: "Umstellen",
            }))
          )
            return;
          await commands.updateDivisionById(divisionId, toDivision(values));
          toast.success("Gespeichert");
        }}
      />
      <Separator />
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle>Spielklasse löschen</CardTitle>
          <CardDescription>Löscht die Klasse mit allen Gruppen, Spielen und Ergebnissen.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="destructive" disabled={remove.isPending} onClick={() => remove.mutate(division)}>
            Spielklasse löschen
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
