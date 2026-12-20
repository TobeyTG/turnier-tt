import { useMutation, useSuspenseQueries } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { commands } from "@/bindings";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Button } from "@/components/ui/button";
import { ResultDialog } from "@/features/matches/ResultDialog";
import { setScore } from "@/features/matches/status";
import { CupTable } from "@/features/cup/CupTable";
import { cupWarnings } from "@/features/cup/warnings";
import { impactOf, impactText } from "@/features/matches/impact";
import { cupQuery, divisionMatchesQuery, divisionQuery, participantsQuery } from "@/queries";
import type { MatchDetails } from "@/types/db";
import { playerName } from "@/utils/format";

export const Route = createFileRoute("/_app/divisions/$divisionId/cup")({
  staticData: { title: "Cup" },
  validateSearch: z.object({ match: z.number().optional() }),
  loader: ({ context: { queryClient }, params: { divisionId } }) =>
    Promise.all([queryClient.query(cupQuery(divisionId)), queryClient.query(divisionMatchesQuery(divisionId))]),
  component: CupPage,
});

/** MKTT Cup-System: six Swiss-style rounds, each drawn when the previous one is played. */
function CupPage() {
  const { divisionId } = Route.useParams();
  const { match } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const [{ data: cup }, { data: matches }, { data: participants }, { data: division }] = useSuspenseQueries({
    queries: [
      cupQuery(divisionId),
      divisionMatchesQuery(divisionId),
      participantsQuery(divisionId),
      divisionQuery(divisionId),
    ],
  });
  const warnings = cup.round === 0 ? cupWarnings(participants) : [];
  const draw = useMutation({ mutationFn: () => commands.drawCupRound(divisionId) });
  const undo = useMutation({ mutationFn: () => commands.deleteCupRound(divisionId) });
  // 5–8 players play everyone against everyone: one group instead of the Cup.
  const roundRobin = useMutation({
    mutationFn: async () => {
      await commands.updateDivisionById(divisionId, { ...division, cup_system: false });
      await commands.setupGroups(divisionId, 1, participants.length);
      await commands.drawGroups(divisionId);
    },
    onSuccess: () => navigate({ to: "/divisions/$divisionId/groups", params: { divisionId } }),
  });
  const smallField = cup.round === 0 && participants.length >= 5 && participants.length <= 8;
  const rounds = Array.from({ length: cup.round }, (_, index) => cup.round - index).map((round) => ({
    round,
    matches: matches
      .filter((m) => m.match.match_type === "cup" && m.match.round === round)
      .toSorted((a, b) => a.match.id - b.match.id),
  }));
  const finished = cup.round === cup.rounds && !cup.round_open;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={cup.round_open || finished || draw.isPending} onClick={() => draw.mutate()}>
          {finished ? "Alle Runden gespielt" : `Runde ${cup.round + 1} auslosen`}
        </Button>
        {cup.round > 0 && (
          <ConfirmButton
            variant="outline"
            title={`Runde ${cup.round} zurücknehmen?`}
            description={`Geht nur, solange in der Runde noch kein Ergebnis eingetragen ist. ${impactText(impactOf(rounds[0]?.matches ?? []))}`}
            confirmLabel="Zurücknehmen"
            disabled={undo.isPending}
            onConfirm={() => undo.mutate()}
          >
            Runde {cup.round} zurücknehmen
          </ConfirmButton>
        )}
        <span className="text-sm text-muted-foreground">
          {cup.round} von {cup.rounds} Runden
          {cup.round_open && " · Runde läuft"}
        </span>
      </div>

      {warnings.map((warning) => (
        <p key={warning} role="note" className="text-sm text-amber-700 dark:text-amber-400">
          {warning}
        </p>
      ))}

      {smallField && (
        <Button
          variant="outline"
          className="self-start"
          disabled={roundRobin.isPending}
          onClick={() => roundRobin.mutate()}
        >
          Als Gruppe spielen (jeder gegen jeden)
        </Button>
      )}

      <CupTable rows={cup.standings} />

      {rounds.map(({ round, matches }) => (
        <section key={round} aria-label={`Runde ${round}`}>
          <h3 className="mb-2 font-heading font-semibold">Runde {round}</h3>
          <div className="grid gap-1.5 md:grid-cols-2">
            {matches.map((m) => (
              <CupMatch key={m.match.id} match={m} onOpen={(id) => navigate({ search: { match: id } })} />
            ))}
          </div>
        </section>
      ))}
      <ResultDialog matchId={match} onClose={() => navigate({ search: {} })} />
    </div>
  );
}

function CupMatch({ match, onOpen }: { match: MatchDetails; onOpen: (id: number) => void }) {
  if (!match.player2) {
    return (
      <div className="rounded-lg border px-3 py-2 text-sm text-muted-foreground">
        {playerName(match.player1, match.partner1)} – Freilos
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={() => onOpen(match.match.id)}
      className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-sm hover:bg-muted"
    >
      <span className="truncate">
        {playerName(match.player1, match.partner1)} – {playerName(match.player2, match.partner2)}
      </span>
      <span className="shrink-0 text-muted-foreground tabular-nums">
        {match.match.done ? setScore(match) : match.match.table_name ? `Tisch ${match.match.table_name}` : "offen"}
      </span>
    </button>
  );
}
