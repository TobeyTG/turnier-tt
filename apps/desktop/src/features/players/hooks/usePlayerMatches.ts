import { useSuspenseQueries } from "@tanstack/react-query";
import type { Participant_Serialize as Participant, Team_Serialize as Team } from "@/bindings";
import { seenBy } from "@/features/matches/lib/perspective";
import { useForecast } from "@/features/schedule/hooks/useForecast";
import {
  divisionsQuery,
  finishedMatchesQuery,
  openMatchesQuery,
  participantsQuery,
  standingsQuery,
  teamsQuery,
} from "@/queries";
import type { MatchDetails } from "@/types/db";
import { byStart, playedBy } from "../lib/playerMatches";

/** Everything a player asks at the desk: classes, group places, matches to come and results. */
export function usePlayerMatches(playerId: number) {
  const [{ data: divisions }, { data: open }, { data: finished }] = useSuspenseQueries({
    queries: [divisionsQuery, openMatchesQuery, finishedMatchesQuery],
  });
  const { matches: planned } = useForecast();
  const participants = useSuspenseQueries({ queries: divisions.map((d) => participantsQuery(d.id)) });
  const teams = useSuspenseQueries({
    queries: divisions.filter((d) => d.division_type === "team").map((d) => teamsQuery(d.id)),
    combine: (results) => results.flatMap(({ data }: { data: Team[] }) => data),
  }).filter(({ members }) => members.some((m) => m.id === playerId));

  // Teams play under an entry of their own, a pair under the one of its first player.
  const ids = new Set([playerId, ...teams.map(({ team }) => team.id)]);
  const mine = (matches: MatchDetails[]) =>
    matches.flatMap((m) => {
      const id = playedBy(m, ids);
      return id === undefined ? [] : [seenBy(m, id)];
    });
  const startOf = (m: MatchDetails) =>
    m.match.planned_at ? new Date(m.match.planned_at).getTime() : planned.get(m.match.id)?.start;
  const toPlay = mine(open).toSorted(byStart(startOf));
  // Results taken over into an Endrunde are listed once, where they were played.
  const played = mine(finished)
    .filter((m) => m.match.carried_from === null && m.player1 && m.player2)
    .toSorted((a, b) => (b.match.finished_at ?? 0) - (a.match.finished_at ?? 0) || b.match.id - a.match.id);

  const entries = divisions.flatMap((division, index) => {
    const entry = participants[index].data.find(
      (p: Participant) => ids.has(p.player.id) || (p.partner && ids.has(p.partner.id)),
    );
    if (!entry) return [];
    const group = [...open, ...finished].find(
      (m) =>
        m.group &&
        m.match.division_id === division.id &&
        (m.player1?.id === entry.player.id || m.player2?.id === entry.player.id),
    )?.group;
    return [{ division, entry, group: group ?? undefined }];
  });
  const drawn = entries.flatMap(({ group }) => (group ? [group.id] : []));
  const standings = useSuspenseQueries({ queries: drawn.map((groupId) => standingsQuery(groupId)) });

  return {
    toPlay,
    played,
    startOf,
    entries: entries.map(({ division, entry, group }) => ({
      division,
      entry,
      group,
      standing: group && standings[drawn.indexOf(group.id)].data.find((s) => s.player.id === entry.player.id),
    })),
  };
}
