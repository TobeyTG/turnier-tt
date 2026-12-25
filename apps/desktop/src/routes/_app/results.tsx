import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { DataTable } from "@/components/data-table/DataTable";
import { Trophy } from "lucide-react";
import { commands } from "@/bindings";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/layout/PageHeader";
import { OptionSelect } from "@/components/OptionSelect";
import { matchColumns } from "@/features/matches/lib/columns";
import { matchSearchText } from "@/features/matches/lib/status";
import { ExportClickTtButton } from "@/features/matches/components/ExportClickTtButton";
import { ResultDialog } from "@/features/matches/components/ResultDialog";
import { divisionsQuery, finishedMatchesQuery } from "@/queries";

export const Route = createFileRoute("/_app/results")({
  staticData: { title: "Ergebnisse" },
  validateSearch: z.object({ q: z.string().optional(), division: z.number().optional(), match: z.number().optional() }),
  loader: ({ context: { queryClient } }) => queryClient.query(finishedMatchesQuery),
  component: ResultsPage,
});

const columns = [
  matchColumns.id,
  matchColumns.division,
  matchColumns.stage,
  matchColumns.player1,
  matchColumns.player2,
  matchColumns.result,
  matchColumns.sets,
];

function ResultsPage() {
  const { q, division, match } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: finished } = useSuspenseQuery(finishedMatchesQuery);
  const { data: divisions } = useSuspenseQuery(divisionsQuery);
  const results = finished
    .filter((m) => division === undefined || m.match.division_id === division)
    .toSorted((a, b) => b.match.id - a.match.id);
  const divisionOptions = { all: "Alle Klassen", ...Object.fromEntries(divisions.map((d) => [String(d.id), d.name])) };

  return (
    <>
      <PageHeader title="Ergebnisse" description="Zum Korrigieren ein Spiel anklicken">
        <Button variant="outline" onClick={() => commands.createWindow("/winners", "print-winners", "Siegerliste")}>
          <Trophy />
          Siegerliste
        </Button>
        <ExportClickTtButton />
      </PageHeader>
      <DataTable
        id="results"
        columns={columns}
        data={results}
        searchText={matchSearchText}
        searchPlaceholder="Spieler, Klasse oder Nr. – z. B. Boll Ma"
        getRowId={(m) => String(m.match.id)}
        search={q}
        onSearchChange={(value) => navigate({ search: (s) => ({ ...s, q: value || undefined }), replace: true })}
        toolbar={
          <OptionSelect
            options={divisionOptions}
            value={division === undefined ? "all" : String(division)}
            onValueChange={(value) =>
              navigate({
                search: (s) => ({ ...s, division: value === "all" ? undefined : Number(value) }),
                replace: true,
              })
            }
            aria-label="Spielklasse"
          />
        }
        emptyText="Noch keine Ergebnisse"
        onRowClick={(m) => navigate({ search: (s) => ({ ...s, match: m.match.id }) })}
      />
      <ResultDialog matchId={match} onClose={() => navigate({ search: (s) => ({ ...s, match: undefined }) })} />
    </>
  );
}
