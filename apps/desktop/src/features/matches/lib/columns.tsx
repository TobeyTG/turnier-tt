import { columnHelper } from "@/components/data-table/columns";
import { StatusBadge } from "@/components/StatusBadge";
import type { MatchDetails } from "@/types/db";
import { playerName } from "@/utils/format";
import { matchStatus, setDetails, setScore, stageLabel, stageOrder } from "./status";

const column = columnHelper<MatchDetails>();

export const matchColumns = {
  id: column.accessor((m) => m.match.id, { id: "id", header: "Nr.", meta: { className: "w-16" } }),
  division: column.accessor((m) => m.division?.name ?? "", { id: "division", header: "Klasse" }),
  stage: column.accessor(stageLabel, {
    id: "stage",
    header: "Runde",
    sortFn: (a, b) => stageOrder(a.original).localeCompare(stageOrder(b.original), "de", { numeric: true }),
  }),
  player1: column.accessor((m) => playerName(m.player1, m.partner1), { id: "player1", header: "Spieler 1" }),
  player2: column.accessor((m) => playerName(m.player2, m.partner2), { id: "player2", header: "Spieler 2" }),
  result: column.accessor(setScore, { id: "result", header: "Ergebnis", enableSorting: false }),
  sets: column.accessor(setDetails, {
    id: "sets",
    header: "Sätze",
    enableSorting: false,
    cell: (info) => <span className="text-muted-foreground tabular-nums">{info.getValue()}</span>,
  }),
  status: column.accessor((m) => matchStatus(m).label, {
    id: "status",
    header: "Status",
    cell: (info) => {
      const { tone, label } = matchStatus(info.row.original);
      return <StatusBadge tone={tone}>{label}</StatusBadge>;
    },
  }),
};
