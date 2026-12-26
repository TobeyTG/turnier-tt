type CalledRow = {
  id: string;
  division_id: string;
  player1?: string | null;
  player2?: string | null;
  table_name?: string | null;
  done: unknown;
};
type Before = { id: string; table_name: string | null; player1: string | null; player2: string | null };
export type Call = { id: string; division_id: string; table: string; sides: string[] };
type Pair = { division_id: string; player_id: string; partner_id: string | null };

/**
 * The matches a sync brings to a table: called just now, or moved to another one. A corrected result can
 * also swap a player in a match already called; then only the new one is told.
 */
export function newCalls(rows: CalledRow[], before: Before[]): Call[] {
  const known = new Map(before.map((match) => [match.id, match]));
  return rows.flatMap(({ id, division_id, player1, player2, table_name, done }) => {
    if (!table_name || done) return [];
    const old = known.get(id);
    const told = old?.table_name === table_name ? [old.player1, old.player2] : [];
    const sides = [player1, player2].filter((player) => typeof player === "string" && !told.includes(player));
    return sides.length ? [{ id, division_id, table: table_name, sides: sides as string[] }] : [];
  });
}

/** Each call with everyone who has to go to the table, partners in a double too. */
export function withPartners(calls: Call[], pairs: Pair[]) {
  // Looked up, not searched per call: anyone may sync, and a huge tournament must not stall the site.
  const partners = new Map(pairs.map((pair) => [`${pair.division_id} ${pair.player_id}`, pair.partner_id]));
  return calls.map((call) => ({
    call,
    players: [
      ...new Set(
        call.sides.flatMap((player) => {
          const partner = partners.get(`${call.division_id} ${player}`);
          return partner ? [player, partner] : [player];
        }),
      ),
    ],
  }));
}
