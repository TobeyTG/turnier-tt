import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { commands } from "@/bindings";
import { PageHeader } from "@/components/layout/PageHeader";
import { DivisionForm } from "@/features/divisions/components/DivisionForm";
import { formValuesOf, toDivision } from "@/features/divisions/lib/schema";

export const Route = createFileRoute("/_app/divisions/new")({
  staticData: { title: "Neue Spielklasse" },
  component: NewDivisionPage,
});

function NewDivisionPage() {
  const navigate = useNavigate();
  return (
    <>
      <PageHeader title="Neue Spielklasse" />
      <DivisionForm
        defaultValues={formValuesOf()}
        submitLabel="Spielklasse erstellen"
        onSubmit={async (values) => {
          await commands.createDivision(toDivision(values));
          toast.success("Spielklasse wurde erstellt");
          await navigate({ to: "/divisions" });
        }}
      />
    </>
  );
}
