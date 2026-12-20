import type { MatchDetails } from "@/types/db";

export const playersOf = (m: MatchDetails) =>
  [m.player1, m.partner1, m.player2, m.partner2].flatMap((p) => (p ? [p.id] : []));

/** When each player last finished a match, in unix seconds. */
export function lastPlayedOf(finished: MatchDetails[]) {
  const last = new Map<number, number>();
  for (const m of finished) {
    const at = m.match.finished_at;
    if (at) for (const id of playersOf(m)) last.set(id, Math.max(last.get(id) ?? 0, at));
  }
  return last;
}

/** Minutes the most recently active player of `match` has rested, if under `limit`. */
export function restMinutes(match: MatchDetails, lastPlayed: ReadonlyMap<number, number>, now: number, limit = 10) {
  const latest = Math.max(0, ...playersOf(match).map((id) => lastPlayed.get(id) ?? 0));
  const minutes = Math.floor((now - latest) / 60);
  return latest && minutes < limit ? minutes : undefined;
}

/** Everyone playing at a table right now, partners included. */
export const busyPlayersOf = (onTable: MatchDetails[]) => new Set(onTable.flatMap(playersOf));

export const isBusy = (match: MatchDetails, busy: ReadonlySet<number>) => playersOf(match).some((id) => busy.has(id));

/**
 * Pairs free tables with the first matches of the queue whose players are all free, skipping a
 * match whose player is still at a table (or was just called) instead of waiting for it.
 */
export function planFill(queue: MatchDetails[], freeTables: number[], busy: ReadonlySet<number>) {
  const taken = new Set(busy);
  const plan: { matchId: number; table: number }[] = [];
  for (const match of queue) {
    if (plan.length === freeTables.length) break;
    if (isBusy(match, taken)) continue;
    playersOf(match).forEach((id) => taken.add(id));
    plan.push({ matchId: match.match.id, table: freeTables[plan.length] });
  }
  return plan;
}
