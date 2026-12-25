import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { z } from "zod";
import { columnHelper } from "@/components/data-table/columns";
import { DataTable } from "@/components/data-table/DataTable";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { divisionTypes, labelOf, phases } from "@/features/divisions/lib/labels";
import { useDivisionActions } from "@/features/divisions/hooks/useDivisionActions";
import { divisionsQuery } from "@/queries";
import type { Division } from "@/types/db";
import { formatDate } from "@/utils/format";

export const Route = createFileRoute("/_app/divisions/")({
  validateSearch: z.object({ q: z.string().optional() }),
  loader: ({ context: { queryClient } }) => queryClient.query(divisionsQuery),
  component: DivisionsPage,
});

const column = columnHelper<Division>();
const columns = [
  column.accessor("name", { header: "Name", cell: (info) => <span className="font-medium">{info.getValue()}</span> }),
  column.accessor((d) => labelOf(divisionTypes, d.division_type), { id: "type", header: "Art" }),
  column.accessor("date", { header: "Datum", cell: (info) => formatDate(info.getValue()) }),
  column.accessor("time", { header: "Beginn" }),
  column.accessor("phase", {
    header: "Status",
    cell: (info) => (
      <StatusBadge tone={info.getValue() ? "primary" : "neutral"}>
        {info.getValue() ? labelOf(phases, info.getValue()) : "Vorbereitung"}
      </StatusBadge>
    ),
  }),
];

function DivisionsPage() {
  const { data: divisions } = useSuspenseQuery(divisionsQuery);
  const { q } = Route.useSearch();
  const actionsOf = useDivisionActions();
  const navigate = useNavigate({ from: Route.fullPath });

  return (
    <>
      <PageHeader title="Spielklassen" description={`${divisions.length} Spielklassen`}>
        <Button render={<Link to="/divisions/new" />}>
          <Plus />
          Neue Spielklasse
        </Button>
      </PageHeader>
      <DataTable
        id="divisions"
        columns={columns}
        data={divisions}
        searchText={(d) => d.name}
        search={q}
        onSearchChange={(value) => navigate({ search: { q: value || undefined }, replace: true })}
        emptyText="Noch keine Spielklassen"
        rowActions={actionsOf}
        onRowClick={(division) => navigate({ to: "/divisions/$divisionId", params: { divisionId: division.id } })}
      />
    </>
  );
}
