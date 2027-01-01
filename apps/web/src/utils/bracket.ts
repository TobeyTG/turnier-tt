import type { Match } from "@/types/server";

type Entry = { match: Pick<Match, "id" | "round" | "parent_match_id"> };

/** The app's id: Live appends the tournament's uuid to it, but not to `parent_match_id`. */
const localId = ({ match }: Entry) => match.id.slice(0, -36);

/** The rounds of one bracket, first round first; the matches stand in the order they meet. */
export function bracketColumns<T extends Entry>(matches: T[]): T[][] {
  const rounds = Map.groupBy(matches, (m) => m.match.round ?? 0);
  const columns = [...rounds.keys()].toSorted((a, b) => a - b).map((round) => rounds.get(round)!);
  for (let i = columns.length - 1; i >= 0; i--) {
    const parents = new Map(columns[i + 1]?.map((m, index) => [localId(m), index]));
    const place = (m: T) => parents.get(m.match.parent_match_id ?? "") ?? 0;
    columns[i] = columns[i].toSorted((a, b) => place(a) - place(b) || Number(localId(a)) - Number(localId(b)));
  }
  return columns;
}

/**
 * How the matches of a round lead to the next one: two into one, one into one (the losers
 * bracket of a double KO), or not in a way that lines could show. Same as in the desktop app.
 */
export function linkOf(column: Entry[], next: Entry[] | undefined): "pairs" | "straight" | undefined {
  if (!next) return undefined;
  const leadsTo = (target: (index: number) => number) =>
    column.every((m, index) => {
      const parent = next[target(index)];
      return !!parent && m.match.parent_match_id === localId(parent);
    });
  if (column.length === next.length * 2 && leadsTo((index) => Math.floor(index / 2))) return "pairs";
  if (column.length === next.length && leadsTo((index) => index)) return "straight";
  return undefined;
}
