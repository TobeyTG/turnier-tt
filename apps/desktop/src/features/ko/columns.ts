import type { MatchDetails } from "@/types/db";

export const placeOf = (m: MatchDetails) => m.match.place ?? (m.match.third_place ? 3 : 1);

/** Every bracket's final has no parent: the main one (place 1), then one per placement bracket. */
export function bracketRoots(matches: MatchDetails[]) {
  const [main, ...rest] = matches
    .filter((m) => m.match.parent_match_id === null)
    .toSorted((a, b) => placeOf(a) - placeOf(b));
  // Byes can leave a placement bracket with nobody to play for it.
  return { main, placementFinals: rest.filter((m) => !m.match.done || m.player1 || m.player2) };
}

/** The rounds below `root`, first round first; each pair of matches feeds the one beside it. */
export function bracketColumns(matches: MatchDetails[], root: MatchDetails): MatchDetails[][] {
  const children = new Map<number, MatchDetails[]>();
  for (const match of matches) {
    const parent = match.match.parent_match_id;
    if (parent !== null) children.set(parent, [...(children.get(parent) ?? []), match]);
  }
  const levels = [[root]];
  for (;;) {
    const next = levels[0].flatMap((m) => (children.get(m.match.id) ?? []).toSorted((a, b) => a.match.id - b.match.id));
    if (next.length === 0) return levels;
    levels.unshift(next);
  }
}

/** `from`: how many rounds of the bracket come before the first column. */
export type BracketPage = { columns: MatchDetails[][]; from: number };

/** Cuts a bracket too tall for one page into its branches, and the rounds where they meet. */
export function bracketPages(columns: MatchDetails[][], perPage: number, from = 0): BracketPage[] {
  const depth = Math.max(1, Math.floor(Math.log2(perPage)));
  if (columns[0].length <= perPage || columns.length <= depth) return [{ columns, from }];
  const matches = columns.slice(0, depth + 1).flat();
  return [
    ...columns[depth].map((root) => ({ columns: bracketColumns(matches, root), from })),
    ...bracketPages(columns.slice(depth), perPage, from + depth),
  ];
}
