import { useSuspenseQuery } from "@tanstack/react-query";
import { koEntrantsQuery } from "@/queries";

/** Where the players of a bracket come from, by player id: `A1` is the winner of group A. */
export function useGroupPlaces(divisionId: number): ReadonlyMap<number, string> {
  const { data: entrants } = useSuspenseQuery(koEntrantsQuery(divisionId));
  return new Map(entrants.flatMap(({ player, group, place }) => (group ? [[player.id, `${group}${place}`]] : [])));
}
