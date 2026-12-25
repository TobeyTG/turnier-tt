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
 * match whose player is still at a table (or was just called) instead of waiting for it. A
 * match from the Zeitplan goes to its planned table if that one is free.
 */
export function planFill(queue: MatchDetails[], freeTables: number[], busy: ReadonlySet<number>) {
  const taken = new Set(busy);
  const tables = new Set(freeTables);
  const plan: { matchId: number; table: number }[] = [];
  for (const match of queue) {
    if (tables.size === 0) break;
    if (isBusy(match, taken)) continue;
    playersOf(match).forEach((id) => taken.add(id));
    const planned = match.match.planned_table;
    const table = planned !== null && tables.has(planned) ? planned : tables.values().next().value!;
    tables.delete(table);
    plan.push({ matchId: match.match.id, table });
  }
  return plan;
}

/** The Zeitplan's matches first, by time and table; then the rest by round. */
export function queueOrder(a: MatchDetails, b: MatchDetails) {
  const [pa, pb] = [a.match.planned_at, b.match.planned_at];
  if (pa && pb) return pa.localeCompare(pb) || (a.match.planned_table ?? 0) - (b.match.planned_table ?? 0);
  if (pa || pb) return pa ? -1 : 1;
  return (a.match.round ?? 0) - (b.match.round ?? 0) || a.match.id - b.match.id;
}
