import type { MatchDetails } from "@/types/db";

/** Which of these players or teams plays in the match. */
export const playedBy = (m: MatchDetails, ids: ReadonlySet<number>) =>
  [m.player1, m.partner1, m.player2, m.partner2].find((p) => p && ids.has(p.id))?.id;

/** At a table first, then by time; matches still waiting for an opponent come last. */
export const byStart = (startOf: (m: MatchDetails) => number | undefined) => (a: MatchDetails, b: MatchDetails) =>
  Number(!a.match.table_name) - Number(!b.match.table_name) ||
  Number(!a.player2 || !a.player1) - Number(!b.player2 || !b.player1) ||
  (startOf(a) ?? Infinity) - (startOf(b) ?? Infinity) ||
  (a.match.round ?? 0) - (b.match.round ?? 0) ||
  a.match.id - b.match.id;
