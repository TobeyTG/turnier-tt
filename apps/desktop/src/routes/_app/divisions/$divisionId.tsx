import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import { Award, FileText, Printer } from "lucide-react";
import { z } from "zod";
import { commands } from "@/bindings";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { DivisionTabs } from "@/features/divisions/DivisionTabs";
import { divisionTypes, labelOf, phases } from "@/features/divisions/labels";
import { divisionQuery, participantsQuery } from "@/queries";
import { formatDate } from "@/utils/format";

export const Route = createFileRoute("/_app/divisions/$divisionId")({
  params: {
    parse: (params) => ({ divisionId: z.coerce.number().int().parse(params.divisionId) }),
    stringify: ({ divisionId }) => ({ divisionId: String(divisionId) }),
  },
  loader: ({ context: { queryClient }, params: { divisionId } }) =>
    Promise.all([queryClient.query(divisionQuery(divisionId)), queryClient.query(participantsQuery(divisionId))]),
  component: DivisionLayout,
});

function DivisionLayout() {
  const { divisionId } = Route.useParams();
  const { data: division } = useSuspenseQuery(divisionQuery(divisionId));
  const { data: participants } = useSuspenseQuery(participantsQuery(divisionId));
  const meta = [
    `${participants.length} Teilnehmer`,
    division.division_type && labelOf(divisionTypes, division.division_type),
    division.phase ? labelOf(phases, division.phase) : "Vorbereitung",
    `${formatDate(division.date)}${division.time ? `, ${division.time}` : ""}`,
  ];

  return (
    <>
      <PageHeader title={division.name} description={meta.filter(Boolean).join(" · ")}>
        <Button
          variant="outline"
          onClick={() =>
            commands.createWindow(`/print/${divisionId}`, `print-${divisionId}`, `Druck – ${division.name}`)
          }
        >
          <Printer />
          Drucken
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            commands.createWindow(
              `/certificates/${divisionId}`,
              `certificates-${divisionId}`,
              `Urkunden – ${division.name}`,
            )
          }
        >
          <Award />
          Urkunden
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            commands.createWindow(`/sheets?division=${divisionId}`, `sheets-${divisionId}`, `Zettel – ${division.name}`)
          }
        >
          <FileText />
          Zettel
        </Button>
      </PageHeader>
      <DivisionTabs divisionId={divisionId} cup={division.cup_system} />
      <Outlet />
    </>
  );
}
