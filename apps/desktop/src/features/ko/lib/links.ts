import type { MatchDetails } from "@/types/db";

/**
 * How the matches of a round lead to the next one: two into one, one into one (the losers
 * bracket of a double KO), or not in a way that lines could show.
 */
export function linkOf(column: MatchDetails[], next: MatchDetails[] | undefined): "pairs" | "straight" | undefined {
  if (!next) return undefined;
  const leadsTo = (target: (index: number) => number) =>
    column.every((m, index) => m.match.parent_match_id === next[target(index)]?.match.id);
  if (column.length === next.length * 2 && leadsTo((index) => Math.floor(index / 2))) return "pairs";
  if (column.length === next.length && leadsTo((index) => index)) return "straight";
  return undefined;
}
