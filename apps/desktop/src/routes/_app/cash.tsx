import { useMutation } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { MoreHorizontal } from "lucide-react";
import { z } from "zod";
import { commands } from "@/bindings";
import { MenuButton } from "@/components/ActionMenu";
import { columnHelper } from "@/components/data-table/columns";
import { DataTable } from "@/components/data-table/DataTable";
import { PageHeader } from "@/components/layout/PageHeader";
import { OptionSelect } from "@/components/OptionSelect";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { type CashRow as Row, euro } from "@/features/cash/lib/rows";
import { useCashRows } from "@/features/cash/hooks/useCashRows";
import { divisionsQuery, participantsQuery, playersQuery } from "@/queries";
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

const receipt = (ids: number[], title: string) =>
  commands.createWindow(`/receipt?players=${ids.join(",")}`, `print-receipt-${ids.join("-")}`, title);

const column = columnHelper<Row>();

const sum = (list: Row[]) => list.reduce((total, r) => total + r.due, 0);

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
      {row.open > 0 ? (
        <Button size="sm" disabled={pay.isPending} onClick={() => pay.mutate(true)}>
          {euro.format(row.open)} nachkassieren
        </Button>
      ) : (
        <StatusBadge tone="primary">bezahlt</StatusBadge>
      )}
      <MenuButton
        label="Zahlung"
        variant="ghost"
        actions={[
          { label: "Quittung drucken", onSelect: () => receipt([row.player.id], "Quittung") },
          { label: "Storno", onSelect: () => pay.mutate(false), disabled: pay.isPending },
        ]}
      >
        <MoreHorizontal />
      </MenuButton>
    </span>
  );
}

function LateCell({ row }: { row: Row }) {
  const late = useMutation({ mutationFn: (value: boolean) => commands.setLate(row.player.id, value) });
  return (
    <Checkbox
      aria-label={`${playerName(row.player)} nachgemeldet`}
      checked={row.player.late}
      disabled={late.isPending}
      onCheckedChange={(checked) => late.mutate(checked === true)}
    />
  );
}

const columns = [
  column.accessor((r) => playerName(r.player), { id: "name", header: "Name" }),
  column.accessor((r) => r.player.club ?? "", { id: "club", header: "Verein" }),
  column.accessor((r) => r.fees.map((f) => f.name).join(", "), { id: "classes", header: "Klassen" }),
  column.display({
    id: "late",
    header: "Nachmeldung",
    meta: { className: "w-28" },
    cell: (info) => <LateCell row={info.row.original} />,
  }),
  column.accessor("due", {
    header: "Betrag",
    meta: { className: "w-28 text-right tabular-nums" },
    cell: (info) => euro.format(info.getValue()),
  }),
  column.display({
    id: "pay",
    header: "",
    meta: { className: "w-56 text-right" },
    cell: (info) => <PayCell row={info.row.original} />,
  }),
];

function CashPage() {
  const { q, club } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const rows = useCashRows();
  const clubPays = useMutation({ mutationFn: (ids: number[]) => commands.setPaid(ids, true) });

  const visible = club ? rows.filter((r) => r.player.club === club) : rows;
  const unpaid = visible.filter((r) => r.open > 0);
  const paidInClub = visible.filter((r) => r.player.paid);
  const collected = rows.reduce((total, r) => total + (r.player.paid ? (r.player.paid_amount ?? r.due) : 0), 0);
  const clubs = [...new Set(rows.flatMap((r) => (r.player.club ? [r.player.club] : [])))].toSorted();

  return (
    <>
      <PageHeader title="Kasse" description={`${euro.format(collected)} von ${euro.format(sum(rows))} kassiert`}>
        <MenuButton
          label="Weitere Aktionen"
          actions={[
            {
              label: "Kassenbuch drucken",
              onSelect: () => commands.createWindow("/cash-book", "print-cash-book", "Kassenbuch"),
            },
          ]}
        >
          <MoreHorizontal />
        </MenuButton>
      </PageHeader>
      <DataTable
        id="cash"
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
              <>
                <Button
                  variant="outline"
                  disabled={unpaid.length === 0 || clubPays.isPending}
                  onClick={() => clubPays.mutate(unpaid.map((r) => r.player.id))}
                >
                  Verein zahlt alles ({euro.format(unpaid.reduce((total, r) => total + r.open, 0))})
                </Button>
                <Button
                  variant="outline"
                  disabled={paidInClub.length === 0}
                  onClick={() =>
                    receipt(
                      paidInClub.map((r) => r.player.id),
                      `Sammelquittung ${club}`,
                    )
                  }
                >
                  Sammelquittung
                </Button>
              </>
            )}
          </div>
        }
      />
    </>
  );
}
