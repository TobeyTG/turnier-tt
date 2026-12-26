import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, Navigate, useNavigate } from "@tanstack/react-router";
import { Pencil } from "lucide-react";
import { z } from "zod";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ResultDialog } from "@/features/matches/components/ResultDialog";
import { setDetails, setScore, stageLabel } from "@/features/matches/lib/status";
import { PlayerSheet } from "@/features/players/components/PlayerSheet";
import { usePlayerMatches } from "@/features/players/hooks/usePlayerMatches";
import { formatTime } from "@/features/schedule/lib/formatTime";
import {
  divisionsQuery,
  finishedMatchesQuery,
  hallTablesQuery,
  participantsQuery,
  playersQuery,
  teamsQuery,
} from "@/queries";
import type { MatchDetails } from "@/types/db";
import { groupLabel, playerName } from "@/utils/format";

export const Route = createFileRoute("/_app/players_/$playerId")({
  staticData: { title: "Spieler" },
  params: {
    parse: (params) => ({ playerId: z.coerce.number().int().parse(params.playerId) }),
    stringify: ({ playerId }) => ({ playerId: String(playerId) }),
  },
  validateSearch: z.object({ match: z.number().optional(), edit: z.boolean().optional() }),
  loader: async ({ context: { queryClient } }) => {
    const divisions = await queryClient.query(divisionsQuery);
    await Promise.all([
      queryClient.query(playersQuery),
      queryClient.query(finishedMatchesQuery),
      queryClient.query(hallTablesQuery),
      ...divisions.map((d) => queryClient.query(participantsQuery(d.id))),
      ...divisions.filter((d) => d.division_type === "team").map((d) => queryClient.query(teamsQuery(d.id))),
    ]);
  },
  component: PlayerPage,
});

function PlayerPage() {
  const { playerId } = Route.useParams();
  const { match, edit } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: player } = useSuspenseQuery({
    ...playersQuery,
    select: (players) => players.find((p) => p.id === playerId),
  });
  const { toPlay, played, startOf, entries } = usePlayerMatches(playerId);
  // Deleted, here or on another computer.
  if (!player) return <Navigate to="/players" replace />;

  const openMatch = (id: number) => void navigate({ search: { match: id } });
  const meta = [
    player.start_number !== null && `Nr. ${player.start_number}`,
    player.club ?? "ohne Verein",
    `Jahrgang ${player.birth_year}`,
    `TTR ${player.ttr}`,
  ];
  const next = toPlay.find((m) => m.player1 && m.player2) ?? toPlay[0];

  return (
    <>
      <PageHeader title={playerName(player)} description={meta.filter(Boolean).join(" · ")}>
        <Button variant="outline" onClick={() => navigate({ search: { edit: true } })}>
          <Pencil />
          Bearbeiten
        </Button>
      </PageHeader>
      <div className="grid items-start gap-6 xl:grid-cols-[2fr_1fr]">
        <div className="flex min-w-0 flex-col gap-6">
          <NextMatch match={next} start={next && startOf(next)} />
          <Card>
            <CardHeader>
              <CardTitle>Offene Spiele</CardTitle>
            </CardHeader>
            <CardContent>
              {toPlay.length === 0 && <p className="text-muted-foreground">Keine offenen Spiele</p>}
              <ul aria-label="Offene Spiele" className="divide-y">
                {toPlay.map((m) => (
                  <MatchRow key={m.match.id} match={m} onOpen={openMatch}>
                    <span className="text-muted-foreground tabular-nums">{whenAndWhere(m, startOf(m))}</span>
                  </MatchRow>
                ))}
              </ul>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Ergebnisse</CardTitle>
            </CardHeader>
            <CardContent>
              {played.length === 0 && <p className="text-muted-foreground">Noch kein Spiel beendet</p>}
              <ul aria-label="Ergebnisse" className="divide-y">
                {played.map((m) => (
                  <MatchRow key={m.match.id} match={m} onOpen={openMatch}>
                    <span className="text-xs text-muted-foreground tabular-nums">{setDetails(m)}</span>
                    <span className="w-14 text-right font-semibold tabular-nums">{setScore(m)}</span>
                    <Outcome match={m} />
                  </MatchRow>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Spielklassen</CardTitle>
          </CardHeader>
          <CardContent>
            {entries.length === 0 && <p className="text-muted-foreground">In keiner Spielklasse gemeldet</p>}
            <ul aria-label="Spielklassen" className="divide-y">
              {entries.map(({ division, entry, group, standing }) => (
                <li key={division.id} className="py-2">
                  <Link
                    to="/divisions/$divisionId"
                    params={{ divisionId: division.id }}
                    className="font-medium hover:underline"
                  >
                    {division.name}
                  </Link>
                  {entry.withdrawn && (
                    <span className="ml-2">
                      <StatusBadge tone="warning">zurückgezogen</StatusBadge>
                    </span>
                  )}
                  {(entry.partner || entry.player.id !== playerId) && (
                    <p className="text-muted-foreground">{playerName(entry.player, entry.partner)}</p>
                  )}
                  <p className="text-muted-foreground">
                    {group && standing
                      ? `${groupLabel(group.name)} · Platz ${standing.position} · ${standing.record.matches_won}:${standing.record.matches_lost} Spiele`
                      : group
                        ? groupLabel(group.name)
                        : "gemeldet"}
                  </p>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
      <PlayerSheet player={edit ? playerId : undefined} onClose={() => navigate({ search: {} })} />
      <ResultDialog matchId={match} onClose={() => navigate({ search: {} })} />
    </>
  );
}

const opponentOf = (m: MatchDetails) => playerName(m.player2, m.partner2);

function whenAndWhere({ match }: MatchDetails, start: number | undefined) {
  if (match.table_name) return `läuft · Tisch ${match.table_name}`;
  if (match.planned_at) return `${formatTime(new Date(match.planned_at).getTime())} · Tisch ${match.planned_table}`;
  return start ? `≈ ${formatTime(start)}` : "";
}

function NextMatch({ match, start }: { match: MatchDetails | undefined; start: number | undefined }) {
  if (!match) return null;
  const running = !!match.match.table_name;
  return (
    <Card data-testid="next-match" className={running ? "ring-2 ring-primary" : undefined}>
      <CardHeader>
        <CardTitle>{running ? `Spielt gerade an Tisch ${match.match.table_name}` : "Nächstes Spiel"}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <div>
          <p className="font-heading text-xl font-semibold">
            {match.player2 ? `gegen ${opponentOf(match)}` : "Gegner steht noch nicht fest"}
          </p>
          <p className="text-muted-foreground">
            {match.division?.name} · {stageLabel(match)}
          </p>
        </div>
        {!running && <p className="text-lg font-medium tabular-nums">{whenAndWhere(match, start)}</p>}
      </CardContent>
    </Card>
  );
}

function MatchRow({
  match,
  onOpen,
  children,
}: {
  match: MatchDetails;
  onOpen: (matchId: number) => void;
  children: React.ReactNode;
}) {
  return (
    <li>
      <button
        type="button"
        disabled={!match.player1 || !match.player2}
        onClick={() => onOpen(match.match.id)}
        className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left enabled:hover:bg-muted"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{opponentOf(match)}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {match.division?.name} · {stageLabel(match)}
          </span>
        </span>
        {children}
      </button>
    </li>
  );
}

/** The match is already turned so that the player of this page is player 1. */
function Outcome({ match }: { match: MatchDetails }) {
  const winner = match.match.winner;
  if (winner === null)
    return <StatusBadge tone="muted">{match.match.walkover ? "nicht gewertet" : "Remis"}</StatusBadge>;
  return winner === match.player1?.id ? (
    <StatusBadge tone="primary">Sieg</StatusBadge>
  ) : (
    <StatusBadge tone="muted">Niederlage</StatusBadge>
  );
}
