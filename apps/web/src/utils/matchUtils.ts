import type { Match, MatchSet, Player } from "@/types/server";

/** A match with its players and sets, as the queries return it. */
export interface MatchEntry {
  match: Match;
  player1: Player | null | undefined;
  player2: Player | null | undefined;
  sets: MatchSet[];
}

type Ratio = [number, number];

/** Sums, over the player's matches, what `count` gives from their side: [own, opponent's]. */
function tally(entries: MatchEntry[], playerId: string, count: (entry: MatchEntry, first: boolean) => Ratio): Ratio {
  let own = 0;
  let other = 0;
  for (const entry of entries) {
    const first = entry.player1?.id === playerId;
    if (!first && entry.player2?.id !== playerId) continue;
    const [a, b] = count(entry, first);
    own += a;
    other += b;
  }
  return [own, other];
}

/** Matches won and lost; the winner comes from the app, so any number of winning sets works. */
export const calcuateWinLossRatioGame = (entries: MatchEntry[], playerId: string): Ratio =>
  tally(entries, playerId, ({ match }) =>
    match.done && match.winner ? (match.winner === playerId ? [1, 0] : [0, 1]) : [0, 0],
  );

/** Sets won and lost. */
export const calcuateWinLossRatioSet = (entries: MatchEntry[], playerId: string): Ratio =>
  tally(entries, playerId, ({ sets }, first) => {
    const won = sets.filter((s) => s.player1_score > s.player2_score).length;
    const lost = sets.filter((s) => s.player2_score > s.player1_score).length;
    return first ? [won, lost] : [lost, won];
  });

/** Balls won and lost. */
export const calcuateWinLossRatioScore = (entries: MatchEntry[], playerId: string): Ratio =>
  tally(entries, playerId, ({ sets }, first) => {
    const p1 = sets.reduce((sum, s) => sum + s.player1_score, 0);
    const p2 = sets.reduce((sum, s) => sum + s.player2_score, 0);
    return first ? [p1, p2] : [p2, p1];
  });

/** click-TT shorthand from player 1's side: `8` is 11:8, `-6` is 6:11. */
export const setNotation = (sets: MatchSet[]) =>
  sets
    .toSorted((a, b) => a.set_number - b.set_number)
    .map((s) => (s.player1_score > s.player2_score ? String(s.player2_score) : `-${s.player1_score}`))
    .join(", ");

const difference = ([a, b]: Ratio) => a - b;

/** Group order: matches, then sets, then balls, then TTR. */
export const sortPlayers = (players: Player[], matches: MatchEntry[]): Player[] =>
  players.toSorted(
    (a, b) =>
      difference(calcuateWinLossRatioGame(matches, b.id)) - difference(calcuateWinLossRatioGame(matches, a.id)) ||
      difference(calcuateWinLossRatioSet(matches, b.id)) - difference(calcuateWinLossRatioSet(matches, a.id)) ||
      difference(calcuateWinLossRatioScore(matches, b.id)) - difference(calcuateWinLossRatioScore(matches, a.id)) ||
      b.ttr - a.ttr,
  );
