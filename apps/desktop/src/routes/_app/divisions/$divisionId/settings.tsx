import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { commands } from "@/bindings";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { DivisionForm } from "@/features/divisions/DivisionForm";
import { formValuesOf, toDivision } from "@/features/divisions/schema";
import { impactOf, impactText } from "@/features/matches/impact";
import { divisionMatchesQuery, divisionQuery, groupsQuery } from "@/queries";
import { confirm } from "@/utils/confirm";

export const Route = createFileRoute("/_app/divisions/$divisionId/settings")({
  staticData: { title: "Einstellungen" },
  component: DivisionSettings,
});

function DivisionSettings() {
  const { divisionId } = Route.useParams();
  const { data: division } = useSuspenseQuery(divisionQuery(divisionId));
  const { data: matches } = useSuspenseQuery(divisionMatchesQuery(divisionId));
  const { data: groups } = useSuspenseQuery(groupsQuery(divisionId));
  const impact = impactText(impactOf(matches));
  const navigate = useNavigate();
  const remove = useMutation({
    mutationFn: () => commands.deleteDivisionById(divisionId),
    onSuccess: () => {
      toast.success(`${division.name} wurde gelöscht`);
      void navigate({ to: "/divisions" });
    },
  });

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <DivisionForm
        key={division.id}
        defaultValues={formValuesOf(division)}
        submitLabel="Änderungen speichern"
        onSubmit={async (values) => {
          const switches = values.cup_system !== division.cup_system;
          if (
            switches &&
            (matches.length > 0 || groups.length > 0) &&
            !(await confirm({
              title: values.cup_system ? "Auf Cup-System umstellen?" : "Cup-System verlassen?",
              description: `Gruppen, KO-Baum und Cup passen nicht zusammen: alle Spiele und Gruppen dieser Klasse werden zurückgenommen. ${impact}`,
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
          <ConfirmButton
            title={`${division.name} löschen?`}
            description={`Die Klasse verschwindet mit ihren Meldungen, Gruppen, Spielen und Ergebnissen. ${impact}`}
            confirmLabel="Endgültig löschen"
            onConfirm={() => remove.mutate()}
          >
            Spielklasse löschen
          </ConfirmButton>
        </CardContent>
      </Card>
    </div>
  );
}
