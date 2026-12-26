import { and, eq, exists, or } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { matchTable, playerDivisionTable } from "@/db/schema";

/** Matches the player is in, alone or as a partner. A partner counts only in the class the two play together. */
export const playedBy = (db: NodePgDatabase, playerId: string) =>
  or(
    eq(matchTable.player1, playerId),
    eq(matchTable.player2, playerId),
    exists(
      db
        .select()
        .from(playerDivisionTable)
        .where(
          and(
            eq(playerDivisionTable.division_id, matchTable.division_id),
            eq(playerDivisionTable.partner_id, playerId),
            or(
              eq(playerDivisionTable.player_id, matchTable.player1),
              eq(playerDivisionTable.player_id, matchTable.player2),
            ),
          ),
        ),
    ),
  );
