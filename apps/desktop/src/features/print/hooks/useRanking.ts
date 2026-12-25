import { useQuery, useSuspenseQueries } from "@tanstack/react-query";
import { placements } from "@/features/ko/lib/places";
import { cupQuery, divisionMatchesQuery, divisionQuery, groupsQuery, koMatchesQuery, standingsQuery } from "@/queries";

export type Named = { first_name: string; last_name: string; club: string | null };
export type Ranked = { place: number; players: Named[] };

/** The decided places 1 to `upTo` of a class: after the final, the last Cup round, or a played-out single group. */
export function useRanking(divisionId: number, upTo: number) {
  const [{ data: division }, { data: ko }, { data: cup }, { data: groups }, { data: matches }] = useSuspenseQueries({
    queries: [
      divisionQuery(divisionId),
      koMatchesQuery(divisionId),
      cupQuery(divisionId),
      groupsQuery(divisionId),
      divisionMatchesQuery(divisionId),
    ],
  });
  const single = division.system === "groups" && groups.length === 1 && matches.every((m) => m.match.done);
  const { data: table = [] } = useQuery({ ...standingsQuery(groups[0]?.id ?? 0), enabled: single });
  const ranked: Ranked[] = single
    ? table.slice(0, upTo).map((row) => ({
        place: row.position,
        players: row.partner ? [row.player, row.partner] : [row.player],
      }))
    : division.system === "cup"
      ? cup.round === cup.rounds && !cup.round_open
        ? cup.standings.slice(0, upTo).map((row) => ({
            place: row.standing.position,
            players: row.partner ? [row.player, row.partner] : [row.player],
          }))
        : []
      : placements(ko)
          .filter((p) => p.place <= upTo)
          .map((p) => ({ place: p.place, players: p.partner ? [p.player, p.partner] : [p.player] }));
  return { division, ranked };
}
