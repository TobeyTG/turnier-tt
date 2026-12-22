import { notifyClients } from "@/backend/live";
import {
  Division,
  Group,
  GroupPlayer,
  Match,
  MatchSet,
  Player,
  PlayerDivision,
  SyncType,
  TeamGame,
  Tournament,
} from "@/types/client";
import { drizzle } from "drizzle-orm/node-postgres";
import {
  divisionTable,
  groupPlayerTable,
  groupTable,
  matchSetTable,
  matchTable,
  playerDivisionTable,
  playerPinTable,
  playerTable,
  reportTable,
  teamGameTable,
  tournamentTable,
} from "./schema";
import { and, eq, isNull } from "drizzle-orm";

const db = drizzle(process.env.DATABASE_URL!);

enum SyncMethod {
  INSERT = "INSERT",
  UPDATE = "UPDATE",
  DELETE = "DELETE",
}

enum DestinationTable {
  DIVISION = "division",
  TOURNAMENT = "tournament",
  PLAYER = "player",
  PLAYER_DIVISION = "player_division",
  GROUP = "group",
  GROUP_PLAYER = "group_player",
  MATCH = "match",
  SET = "set",
  TEAM_GAME = "team_game",
}

async function savePin(player_id: string, tournament_id: string, pin: string | null | undefined) {
  if (!pin) return;
  await db
    .insert(playerPinTable)
    .values({ player_id, tournament_id, pin })
    .onConflictDoUpdate({ target: playerPinTable.player_id, set: { pin } });
}

export async function saveToDb(data: SyncType) {
  // A re-sent insert (after a failed reply or a restored backup) is already there.
  try {
    switch (data.event.method) {
      case SyncMethod.INSERT:
        switch (data.event.destination_table) {
          case DestinationTable.DIVISION:
            const division = data.event.data as Division;
            const tournament_id = data.tournament.uuid;
            await db
              .insert(divisionTable)
              .values({
                ...division,
                id: division.id + tournament_id,
                tournament_id,
              })
              .onConflictDoNothing();
            break;
          case DestinationTable.TOURNAMENT:
            const tournament = data.event.data as Tournament;
            await db
              .insert(tournamentTable)
              .values({
                ...tournament,
              })
              .onConflictDoNothing();
            break;
          case DestinationTable.PLAYER:
            const { pin, ...player } = data.event.data as Player;
            await db
              .insert(playerTable)
              .values({
                ...player,
                id: player.id + data.tournament.uuid,
                tournament_id: data.tournament.uuid,
                gender: player.gender || "",
              })
              .onConflictDoNothing();
            await savePin(player.id + data.tournament.uuid, data.tournament.uuid, pin);
            break;
          case DestinationTable.PLAYER_DIVISION:
            const player_division = data.event.data as PlayerDivision;
            await db
              .insert(playerDivisionTable)
              .values({
                ...player_division,
                partner_id: player_division.partner_id ? player_division.partner_id + data.tournament.uuid : null,
                player_id: player_division.player_id + data.tournament.uuid,
                division_id: player_division.division_id + data.tournament.uuid,
                tournament_id: data.tournament.uuid,
              })
              .onConflictDoNothing();
            break;
          case DestinationTable.GROUP:
            const group = data.event.data as Group;
            await db
              .insert(groupTable)
              .values({
                ...group,
                id: group.id + data.tournament.uuid,
                division_id: group.division_id + data.tournament.uuid,
              })
              .onConflictDoNothing();
            break;
          case DestinationTable.GROUP_PLAYER:
            const group_player = data.event.data as GroupPlayer;
            await db
              .insert(groupPlayerTable)
              .values({
                ...group_player,
                player_id: group_player.player_id + data.tournament.uuid,
                group_id: group_player.group_id + data.tournament.uuid,
              })
              .onConflictDoNothing();
            break;
          case DestinationTable.MATCH:
            const match = data.event.data as Match;
            await db
              .insert(matchTable)
              .values({
                ...match,
                id: match.id + data.tournament.uuid,
                player1: match.player1 ? match.player1 + data.tournament.uuid : null,
                player2: match.player2 ? match.player2 + data.tournament.uuid : null,
                division_id: match.division_id + data.tournament.uuid,
                group_id: match.group_id ? match.group_id + data.tournament.uuid : null,
                winner: match.winner ? match.winner + data.tournament.uuid : null,
              })
              .onConflictDoNothing();
            break;
          case DestinationTable.SET:
            const set = data.event.data as MatchSet;
            await db
              .insert(matchSetTable)
              .values({
                ...set,
                id: set.id + data.tournament.uuid,
                match_id: set.match_id + data.tournament.uuid,
              })
              .onConflictDoNothing();
            break;
          case DestinationTable.TEAM_GAME:
            const game = data.event.data as TeamGame;
            await db
              .insert(teamGameTable)
              .values({
                ...game,
                id: game.id + data.tournament.uuid,
                match_id: game.match_id + data.tournament.uuid,
              })
              .onConflictDoNothing();
            break;
          default:
            // An older Live does not know newer tables; refusing would hold up every later change.
            console.warn(`Ignoring unknown table ${data.event.destination_table}`);
        }
        break;

      case SyncMethod.UPDATE:
        switch (data.event.destination_table) {
          case DestinationTable.DIVISION:
            const division = data.event.data as Division;
            await db
              .update(divisionTable)
              .set({
                ...division,
                id: division.id + data.tournament.uuid,
              })
              .where(
                and(
                  eq(divisionTable.id, division.id + data.tournament.uuid),
                  eq(divisionTable.tournament_id, data.tournament.uuid),
                ),
              );
            break;
          case DestinationTable.TOURNAMENT:
            const tournament = data.event.data as Tournament;
            await db
              .update(tournamentTable)
              .set({
                ...tournament,
              })
              .where(eq(tournamentTable.uuid, tournament.uuid));
            break;

          case DestinationTable.PLAYER:
            const { pin, ...player } = data.event.data as Player;
            await db
              .update(playerTable)
              .set({
                ...player,
                gender: player.gender || "",
                id: player.id + data.tournament.uuid,
              })
              .where(eq(playerTable.id, player.id + data.tournament.uuid));
            await savePin(player.id + data.tournament.uuid, data.tournament.uuid, pin);
            break;
          case DestinationTable.PLAYER_DIVISION:
            const player_division = data.event.data as PlayerDivision;
            await db
              .update(playerDivisionTable)
              .set({
                ...player_division,
                partner_id: player_division.partner_id ? player_division.partner_id + data.tournament.uuid : null,
                tournament_id: data.tournament.uuid,
                player_id: player_division.player_id + data.tournament.uuid,
                division_id: player_division.division_id + data.tournament.uuid,
              })
              .where(
                and(
                  eq(playerDivisionTable.player_id, player_division.player_id + data.tournament.uuid),
                  eq(playerDivisionTable.division_id, player_division.division_id + data.tournament.uuid),
                  eq(playerDivisionTable.tournament_id, data.tournament.uuid),
                ),
              );
            break;
          case DestinationTable.GROUP:
            const group = data.event.data as Group;
            await db
              .update(groupTable)
              .set({
                ...group,
                id: group.id + data.tournament.uuid,
                division_id: group.division_id + data.tournament.uuid,
              })
              .where(
                and(
                  eq(groupTable.id, group.id + data.tournament.uuid),
                  eq(groupTable.division_id, group.division_id + data.tournament.uuid),
                ),
              );
            break;

          case DestinationTable.GROUP_PLAYER:
            const group_player = data.event.data as GroupPlayer;
            await db
              .update(groupPlayerTable)
              .set({
                ...group_player,
                player_id: group_player.player_id + data.tournament.uuid,
                group_id: group_player.group_id + data.tournament.uuid,
              })
              .where(
                and(
                  eq(groupPlayerTable.player_id, group_player.player_id + data.tournament.uuid),
                  eq(groupPlayerTable.group_id, group_player.group_id + data.tournament.uuid),
                ),
              );
            break;

          case DestinationTable.MATCH:
            const match = data.event.data as Match;
            await db

              .update(matchTable)
              .set({
                ...match,
                id: match.id + data.tournament.uuid,
                player1: match.player1 ? match.player1 + data.tournament.uuid : null,
                player2: match.player2 ? match.player2 + data.tournament.uuid : null,
                division_id: match.division_id + data.tournament.uuid,
                group_id: match.group_id ? match.group_id + data.tournament.uuid : null,
                winner: match.winner ? match.winner + data.tournament.uuid : null,
              })
              .where(
                and(
                  eq(matchTable.id, match.id + data.tournament.uuid),
                  eq(matchTable.division_id, match.division_id + data.tournament.uuid),
                  match.group_id
                    ? eq(matchTable.group_id, match.group_id + data.tournament.uuid)
                    : isNull(matchTable.group_id),
                ),
              );
            if (match.done)
              await db.delete(reportTable).where(eq(reportTable.match_id, match.id + data.tournament.uuid));
            break;
          case DestinationTable.SET:
            const set = data.event.data as MatchSet;
            await db
              .update(matchSetTable)
              .set({
                ...set,
                id: set.id + data.tournament.uuid,
                match_id: set.match_id + data.tournament.uuid,
              })
              .where(
                and(
                  eq(matchSetTable.id, set.id + data.tournament.uuid),
                  eq(matchSetTable.match_id, set.match_id + data.tournament.uuid),
                ),
              );
            break;
        }
        break;
      case SyncMethod.DELETE:
        switch (data.event.destination_table) {
          case DestinationTable.DIVISION:
            const division = data.event.data as Division;
            await db
              .delete(divisionTable)
              .where(
                and(
                  eq(divisionTable.id, String(division.id + data.tournament.uuid)),
                  eq(divisionTable.tournament_id, data.tournament.uuid),
                ),
              );
            break;
          case DestinationTable.TOURNAMENT:
            const tournament = data.event.data as Tournament;
            await db.delete(tournamentTable).where(eq(tournamentTable.uuid, tournament.uuid));
            break;
          case DestinationTable.PLAYER:
            const player = data.event.data as Player;
            await db
              .delete(playerTable)
              .where(
                and(
                  eq(playerTable.id, String(player.id + data.tournament.uuid)),
                  eq(playerTable.tournament_id, data.tournament.uuid),
                ),
              );
            break;
          case DestinationTable.PLAYER_DIVISION:
            const player_division = data.event.data as PlayerDivision;
            await db
              .delete(playerDivisionTable)
              .where(
                and(
                  eq(playerDivisionTable.player_id, String(player_division.player_id + data.tournament.uuid)),
                  eq(playerDivisionTable.division_id, String(player_division.division_id + data.tournament.uuid)),
                  eq(playerDivisionTable.tournament_id, data.tournament.uuid),
                ),
              );
            break;
          case DestinationTable.GROUP:
            const group = data.event.data as Group;
            await db
              .delete(groupTable)
              .where(
                and(
                  eq(groupTable.id, String(group.id + data.tournament.uuid)),
                  eq(groupTable.division_id, String(group.division_id + data.tournament.uuid)),
                ),
              );
            break;
          case DestinationTable.GROUP_PLAYER:
            const group_player = data.event.data as GroupPlayer;
            await db
              .delete(groupPlayerTable)
              .where(
                and(
                  eq(groupPlayerTable.player_id, String(group_player.player_id + data.tournament.uuid)),
                  eq(groupPlayerTable.group_id, String(group_player.group_id + data.tournament.uuid)),
                ),
              );
            break;
          case DestinationTable.MATCH:
            const match = data.event.data as Match;
            await db.delete(matchTable).where(eq(matchTable.id, String(match.id + data.tournament.uuid)));
            break;
          case DestinationTable.SET:
            const set = data.event.data as MatchSet;
            await db
              .delete(matchSetTable)
              .where(
                and(
                  eq(matchSetTable.id, String(set.id + data.tournament.uuid)),
                  eq(matchSetTable.match_id, String(set.match_id + data.tournament.uuid)),
                ),
              );
            break;
          case DestinationTable.TEAM_GAME:
            const game = data.event.data as TeamGame;
            await db.delete(teamGameTable).where(eq(teamGameTable.id, game.id + data.tournament.uuid));
            break;
        }
        break;
      default:
        throw new Error("Invalid sync type");
    }
  } catch (error) {
    console.error("Error saving to database:", error);
    throw new Error("Failed to save to database", { cause: error });
  } finally {
    notifyClients();
  }
}
