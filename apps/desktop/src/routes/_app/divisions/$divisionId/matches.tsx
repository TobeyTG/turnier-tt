import { useSuspenseQueries } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { DataTable } from "@/components/data-table/DataTable";
import { matchColumns } from "@/features/matches/lib/columns";
import { matchSearchText } from "@/features/matches/lib/status";
import { ResultDialog } from "@/features/matches/components/ResultDialog";
import { useMatchActions } from "@/features/matches/hooks/useMatchActions";
import { finishedMatchesQuery, openMatchesQuery } from "@/queries";

export const Route = createFileRoute("/_app/divisions/$divisionId/matches")({
  staticData: { title: "Spiele" },
  validateSearch: z.object({ q: z.string().optional(), match: z.number().optional() }),
  loader: ({ context: { queryClient } }) => queryClient.query(finishedMatchesQuery),
  component: DivisionMatches,
});

const columns = [
  matchColumns.id,
  matchColumns.stage,
  matchColumns.player1,
  matchColumns.player2,
  matchColumns.result,
  matchColumns.sets,
  matchColumns.status,
];

function DivisionMatches() {
  const { divisionId } = Route.useParams();
  const { q, match } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const openResult = (id: number) => void navigate({ search: (s) => ({ ...s, match: id }) });
  const actionsOf = useMatchActions(openResult);
  const [{ data: open }, { data: finished }] = useSuspenseQueries({
    queries: [openMatchesQuery, finishedMatchesQuery],
  });
  const matches = [...open, ...finished].filter((m) => m.match.division_id === divisionId && m.player1 && m.player2);

  return (
    <>
      <DataTable
        id="division-matches"
        columns={columns}
        data={matches}
        searchText={matchSearchText}
        searchPlaceholder="Spieler, Klasse oder Nr. – z. B. Boll Ma"
        getRowId={(m) => String(m.match.id)}
        search={q}
        onSearchChange={(value) => navigate({ search: (s) => ({ ...s, q: value || undefined }), replace: true })}
        emptyText="Noch keine Spiele"
        rowActions={actionsOf}
        onRowClick={(m) => openResult(m.match.id)}
      />
      <ResultDialog matchId={match} onClose={() => navigate({ search: (s) => ({ ...s, match: undefined }) })} />
    </>
  );
}
