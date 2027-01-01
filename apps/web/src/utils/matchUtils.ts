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

/** Two points for a won team match, one each for a draw. */
export const teamPoints = (entries: MatchEntry[], playerId: string): Ratio =>
  tally(entries, playerId, ({ match, sets }) => {
    if (!match.done || !(match.winner || sets.length)) return [0, 0];
    return match.winner ? (match.winner === playerId ? [2, 0] : [0, 2]) : [1, 1];
  });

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
export const setNotation = (sets: Pick<MatchSet, "set_number" | "player1_score" | "player2_score">[]) =>
  sets
    .toSorted((a, b) => a.set_number - b.set_number)
    .map((s) => (s.player1_score > s.player2_score ? String(s.player2_score) : `-${s.player1_score}`))
    .join(", ");

/** The app's own id, in front of the tournament's uuid. */
const localId = (id: string) => Number(id.slice(0, -36));

type Compare = (a: Player, b: Player) => number;

const difference = ([a, b]: Ratio) => a - b;

/** Better ratio first; `x:0` beats every other. Nothing played is level, or `0:0` would tie with every ratio. */
const byRatio = (one: Ratio, other: Ratio) => {
  const [[a, b], [c, d]] = [one, other].map(([won, lost]) => (won || lost ? [won, lost] : [1, 1]));
  return c * b - a * d;
};

/** Like the app, a match goes to whoever won more sets; a team match can be drawn. */
const games = (entries: MatchEntry[], playerId: string): Ratio =>
  tally(entries, playerId, (entry) => {
    const [own, other] = calcuateWinLossRatioSet([entry], playerId);
    return [Number(own > other), Number(other > own)];
  });

const byGames =
  (entries: MatchEntry[]): Compare =>
  (a, b) =>
    difference(games(entries, b.id)) - difference(games(entries, a.id));

/**
 * Group order, the same as in the app (apps/desktop/src-tauri/domain/src/standings.rs, ADR 0005):
 * match difference, then for every tie only the matches between the tied players.
 */
export const sortPlayers = (players: Player[], matches: MatchEntry[]): Player[] => {
  const played = matches.filter(({ match }) => match.done);
  return splitAndResolve(
    players.toSorted((a, b) => b.ttr - a.ttr || localId(a.id) - localId(b.id)),
    played,
    byGames(played),
  );
};

function splitAndResolve(players: Player[], matches: MatchEntry[], compare: Compare): Player[] {
  const ties: Player[][] = [];
  for (const player of players.toSorted(compare)) {
    const last = ties.at(-1);
    if (last && compare(last.at(-1)!, player) === 0) last.push(player);
    else ties.push([player]);
  }
  return ties.flatMap((tied) => directComparison(tied, matches));
}

function directComparison(tied: Player[], matches: MatchEntry[]): Player[] {
  const isTied = (player: MatchEntry["player1"]) => tied.some(({ id }) => id === player?.id);
  const between = matches.filter((m) => isTied(m.player1) && isTied(m.player2));
  const criteria: Compare[] = [
    byGames(between),
    (a, b) => byRatio(calcuateWinLossRatioSet(between, a.id), calcuateWinLossRatioSet(between, b.id)),
    (a, b) => byRatio(calcuateWinLossRatioScore(between, a.id), calcuateWinLossRatioScore(between, b.id)),
  ];
  const decides = criteria.find((compare) => tied.some((player) => compare(player, tied[0]) !== 0));
  return decides ? splitAndResolve(tied, between, decides) : tied;
}
