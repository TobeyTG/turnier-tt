import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { commands } from "@/bindings";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { DivisionForm } from "@/features/divisions/DivisionForm";
import { formValuesOf, toDivision } from "@/features/divisions/schema";
import { divisionQuery } from "@/queries";

export const Route = createFileRoute("/_app/divisions/$divisionId/settings")({
  staticData: { title: "Einstellungen" },
  component: DivisionSettings,
});

function DivisionSettings() {
  const { divisionId } = Route.useParams();
  const { data: division } = useSuspenseQuery(divisionQuery(divisionId));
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
            description="Alle Gruppen, Spiele und Ergebnisse dieser Klasse gehen verloren."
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
