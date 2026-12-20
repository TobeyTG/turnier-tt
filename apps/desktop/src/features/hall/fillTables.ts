import type { MatchDetails } from "@/types/db";

const playersOf = (m: MatchDetails) => [m.player1, m.partner1, m.player2, m.partner2].flatMap((p) => (p ? [p.id] : []));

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
