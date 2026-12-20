import { useMutation, useSuspenseQueries, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { commands, type Participant_Serialize as Participant } from "@/bindings";
import { columnHelper } from "@/components/data-table/columns";
import { DataTable } from "@/components/data-table/DataTable";
import { PageHeader } from "@/components/layout/PageHeader";
import { OptionSelect } from "@/components/OptionSelect";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { divisionsQuery, participantsQuery, playersQuery } from "@/queries";
import type { Player } from "@/types/db";
import { playerName } from "@/utils/format";

export const Route = createFileRoute("/_app/cash")({
  staticData: { title: "Kasse" },
  validateSearch: z.object({ q: z.string().optional(), club: z.string().optional() }),
  loader: async ({ context: { queryClient } }) => {
    const divisions = await queryClient.query(divisionsQuery);
    await Promise.all([
      queryClient.query(playersQuery),
      ...divisions.map((d) => queryClient.query(participantsQuery(d.id))),
    ]);
  },
  component: CashPage,
});

const euro = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });

type Row = { player: Player; classes: string[]; due: number };

const column = columnHelper<Row>();

function PayCell({ row }: { row: Row }) {
  const pay = useMutation({ mutationFn: (paid: boolean) => commands.setPaid([row.player.id], paid) });
  if (!row.player.paid)
    return (
      <Button size="sm" disabled={pay.isPending} onClick={() => pay.mutate(true)}>
        Kassieren
      </Button>
    );
  return (
    <span className="flex items-center justify-end gap-2">
      <StatusBadge tone="primary">bezahlt</StatusBadge>
      <Button variant="ghost" size="sm" disabled={pay.isPending} onClick={() => pay.mutate(false)}>
        Storno
      </Button>
    </span>
  );
}

const columns = [
  column.accessor((r) => playerName(r.player), { id: "name", header: "Name" }),
  column.accessor((r) => r.player.club ?? "", { id: "club", header: "Verein" }),
  column.accessor((r) => r.classes.join(", "), { id: "classes", header: "Klassen" }),
  column.accessor("due", {
    header: "Betrag",
    meta: { className: "w-28 text-right tabular-nums" },
    cell: (info) => euro.format(info.getValue()),
  }),
  column.display({
    id: "pay",
    header: "",
    meta: { className: "w-48 text-right" },
    cell: (info) => <PayCell row={info.row.original} />,
  }),
];

/** Entry fees: what every registered player owes for their classes, and who has paid. */
function CashPage() {
  const { q, club } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: players } = useSuspenseQuery(playersQuery);
  const { data: divisions } = useSuspenseQuery(divisionsQuery);
  const registered = useSuspenseQueries({
    queries: divisions.map((d) => ({
      ...participantsQuery(d.id),
      select: (participants: Participant[]) =>
        new Set(participants.flatMap((p) => (p.partner ? [p.player.id, p.partner.id] : [p.player.id]))),
    })),
  }).map((query) => query.data);
  const clubPays = useMutation({ mutationFn: (ids: number[]) => commands.setPaid(ids, true) });

  const rows: Row[] = players.flatMap((player) => {
    const classes = divisions.filter((_, index) => registered[index].has(player.id));
    if (classes.length === 0) return [];
    const due = classes.reduce((sum, d) => sum + (d.start_money ?? 0), 0);
    return [{ player, classes: classes.map((d) => d.name), due }];
  });
  const visible = club ? rows.filter((r) => r.player.club === club) : rows;
  const unpaid = visible.filter((r) => !r.player.paid);
  const sum = (list: Row[]) => list.reduce((total, r) => total + r.due, 0);
  const clubs = [...new Set(rows.flatMap((r) => (r.player.club ? [r.player.club] : [])))].toSorted();

  return (
    <>
      <PageHeader
        title="Kasse"
        description={`${euro.format(sum(rows.filter((r) => r.player.paid)))} von ${euro.format(sum(rows))} kassiert`}
      />
      <DataTable
        columns={columns}
        data={visible}
        searchText={(r) => `${r.player.first_name} ${r.player.last_name} ${r.player.club ?? ""}`}
        getRowId={(r) => String(r.player.id)}
        search={q}
        onSearchChange={(value) => navigate({ search: (s) => ({ ...s, q: value || undefined }), replace: true })}
        emptyText="Noch keine Spieler in einer Spielklasse"
        toolbar={
          <div className="ml-auto flex items-center gap-2">
            <OptionSelect
              options={{ all: "Alle Vereine", ...Object.fromEntries(clubs.map((c) => [c, c])) }}
              value={club ?? "all"}
              onValueChange={(value) =>
                navigate({ search: (s) => ({ ...s, club: value === "all" ? undefined : value }), replace: true })
              }
              aria-label="Verein"
            />
            {club && (
              <Button
                variant="outline"
                disabled={unpaid.length === 0 || clubPays.isPending}
                onClick={() => clubPays.mutate(unpaid.map((r) => r.player.id))}
              >
                Verein zahlt alles ({euro.format(sum(unpaid))})
              </Button>
            )}
          </div>
        }
      />
    </>
  );
}
