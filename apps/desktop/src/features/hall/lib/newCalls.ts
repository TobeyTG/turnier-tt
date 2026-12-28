import type { MatchDetails } from "@/types/db";

/** The open matches as last seen, and whose they are. */
export interface Seen {
  source: string;
  updatedAt: number;
  /** Undefined until matches from this source arrive. */
  open: MatchDetails[] | undefined;
}

type Now = Required<Seen> & { open: MatchDetails[]; ownData: boolean };

/** Own data comes back within moments of the call; what is older was running before, e.g. in a restored backup. */
const freshMs = 60_000;

/**
 * Finds the matches that got a table since `last`, whichever computer called them. After a change of `source`
 * (connected, interrupted, disconnected) the next answer only says what is already running.
 */
export function followCalls(last: Seen, { ownData, ...now }: Now, clock = Date.now()) {
  // These matches may still be the old source's.
  if (last.source !== now.source) return { seen: { ...now, open: undefined }, calls: [] };
  if (last.updatedAt === now.updatedAt) return { seen: last, calls: [] };
  const before = new Map(last.open?.map(({ match }) => [match.id, match]));
  const calls = now.open.filter(({ match: { id, table_name: table, match_date: calledAt } }) => {
    const old = before.get(id);
    // One that was not open before comes from somewhere else, e.g. a backup.
    if (!table || !old || old.table_name === table) return false;
    // At its new table it goes on, with the time of its first call.
    const moved = !!old.table_name && old.match_date === calledAt;
    return moved || !ownData || (!!calledAt && clock - Date.parse(calledAt) < freshMs);
  });
  return {
    seen: now,
    calls: calls.toSorted((a, b) => Number(a.match.table_name) - Number(b.match.table_name)),
  };
}
