import type { Match, MatchSet, Player } from "@/types/server";

export interface MatchEntry {
  match: Match;
  player1: Player | null | undefined;
  player2: Player | null | undefined;
  sets: MatchSet[];
}

type Ratio = [number, number];

/** A match of the first round that waits for a player: only while a bracket is being set by hand. */
const awaitsPlayers = ({ match_type, round, bracket, place, done, player1, player2 }: Match) =>
  match_type === "ko" && round === 1 && !bracket && (place ?? 1) === 1 && !done && !(player1 && player2);

/** The classes whose bracket is still being set; nobody should see it before the draw stands. */
export const unsetBrackets = (matches: Match[]) =>
  new Set(matches.filter(awaitsPlayers).map((match) => match.division_id));

/** `Halbfinale`, or `Runde 1` before the last sixteen. */
export const roundLabel = (round: number, rounds: number) =>
  ["Finale", "Halbfinale", "Viertelfinale", "Achtelfinale"][rounds - round] ?? `Runde ${round}`;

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

export const calcuateWinLossRatioSet = (entries: MatchEntry[], playerId: string): Ratio =>
  tally(entries, playerId, ({ sets }, first) => {
    const won = sets.filter((s) => s.player1_score > s.player2_score).length;
    const lost = sets.filter((s) => s.player2_score > s.player1_score).length;
    return first ? [won, lost] : [lost, won];
  });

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
