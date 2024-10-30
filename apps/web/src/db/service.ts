import { Division, Group, GroupPlayer, Match, Player, PlayerDivision, SyncType, Tournament } from "@/types/sync";
import { drizzle } from "drizzle-orm/node-postgres";
import {
  divisionTable,
  groupPlayerTable,
  groupTable,
  matchTable,
  playerDivisionTable,
  playerTable,
  tournamentTable,
} from "./schema";
import { and, eq } from "drizzle-orm";

const db = drizzle(process.env.DATABASE_URL!);

export async function saveToDb(data: SyncType) {
  console.log("Data received:", data);
  try {
    console.log("Event method:", data.event.method);
    switch (data.event.method) {
      case "INSERT":
        switch (data.event.destination_table) {
          case "division":
            const division = data.event.data as Division;
            const tournament_id = data.tournament.uuid;
            console.log(division);
            await db.insert(divisionTable).values({
              ...division,
              id: division.id + tournament_id,
              tournament_id,
            });
            break;
          case "tournament":
            console.log("Inserting tournament data");
            const tournament = data.event.data as Tournament;
            await db.insert(tournamentTable).values({
              ...tournament,
            });
            break;
          case "player":
            console.log("Inserting player data");
            const player = data.event.data as Player;
            await db.insert(playerTable).values({
              ...player,
              id: player.id + data.tournament.uuid,
              tournament_id: data.tournament.uuid,
              gender: player.gender || "",
            });
            break;
          case "player_division":
            console.log("Inserting player division data");
            const player_division = data.event.data as PlayerDivision;
            await db.insert(playerDivisionTable).values({
              ...player_division,
              player_id: player_division.player_id + data.tournament.uuid,
              division_id: player_division.division_id + data.tournament.uuid,
              tournament_id: data.tournament.uuid,
            });
            break;
          case "group":
            console.log("Inserting group data");
            const group = data.event.data as Group;
            await db.insert(groupTable).values({
              ...group,
              id: group.id + data.tournament.uuid,
              division_id: group.division_id + data.tournament.uuid,
            });
            break;
          case "group_player":
            console.log("Inserting group player data");
            const group_player = data.event.data as GroupPlayer;
            await db.insert(groupPlayerTable).values({
              ...group_player,
              player_id: group_player.player_id + data.tournament.uuid,
              group_id: group_player.group_id + data.tournament.uuid,
            });
            break;
          case "match":
            console.log("Inserting match data");
            const match = data.event.data as Match;
            await db.insert(matchTable).values({
              ...match,
              id: match.id + data.tournament.uuid,
              player1: match.player1 + data.tournament.uuid,
              player2: match.player2 + data.tournament.uuid,
              division_id: match.division_id + data.tournament.uuid,
              group_id: match.group_id + data.tournament.uuid,
            });
            break;
          default:
            throw new Error("Invalid destination table");
        }
        break;

      case "UPDATE":
        switch (data.event.destination_table) {
          case "division":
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
                  eq(divisionTable.tournament_id, data.tournament.uuid)
                )
              );
            break;
          case "tournament":
            console.log("Updating tournament data");
            const tournament = data.event.data as Tournament;
            await db.update(tournamentTable).set({
              ...tournament,
            });
            break;

          case "player":
            console.log("Updating player data");
            const player = data.event.data as Player;
            console.log(player);
            await db
              .update(playerTable)
              .set({
                ...player,
                gender: player.gender || "",
                id: player.id + data.tournament.uuid,
              })
              .where(eq(playerTable.id, player.id + data.tournament.uuid));
            break;
          case "player_division":
            const player_division = data.event.data as PlayerDivision;
            await db
              .update(playerDivisionTable)
              .set({
                ...player_division,
                tournament_id: data.tournament.uuid,
                player_id: player_division.player_id + data.tournament.uuid,
                division_id: player_division.division_id + data.tournament.uuid,
              })
              .where(
                and(
                  eq(playerDivisionTable.player_id, player_division.player_id + data.tournament.uuid),
                  eq(playerDivisionTable.division_id, player_division.division_id + data.tournament.uuid),
                  eq(playerDivisionTable.tournament_id, data.tournament.uuid)
                )
              );
            break;
          case "group":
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
                  eq(groupTable.division_id, group.division_id + data.tournament.uuid)
                )
              );
            break;

          case "group_player":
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
                  eq(groupPlayerTable.group_id, group_player.group_id + data.tournament.uuid)
                )
              );
            break;

          case "match":
            const match = data.event.data as Match;
            await db
              .update(matchTable)
              .set({
                ...match,
                id: match.id + data.tournament.uuid,
                player1: match.player1 + data.tournament.uuid,
                player2: match.player2 + data.tournament.uuid,
                division_id: match.division_id + data.tournament.uuid,
                group_id: match.group_id + data.tournament.uuid,
              })
              .where(
                and(
                  eq(matchTable.id, match.id + data.tournament.uuid),
                  eq(matchTable.division_id, match.division_id + data.tournament.uuid),
                  eq(matchTable.group_id, match.group_id + data.tournament.uuid)
                )
              );
            break;
        }

        break;
      case "DELETE":
        switch (data.event.destination_table) {
          case "division":
            const division = data.event.data as Division;
            await db
              .delete(divisionTable)
              .where(
                and(
                  eq(divisionTable.id, String(division.id + data.tournament.uuid)),
                  eq(divisionTable.tournament_id, data.tournament.uuid)
                )
              );
            break;
          case "tournament":
            const tournament = data.event.data as Tournament;
            await db.delete(tournamentTable).where(eq(tournamentTable.uuid, tournament.uuid));
            break;
          case "player":
            const player = data.event.data as Player;
            await db
              .delete(playerTable)
              .where(
                and(
                  eq(playerTable.id, String(player.id + data.tournament.uuid)),
                  eq(playerTable.tournament_id, data.tournament.uuid)
                )
              );
            break;
          case "player_division":
            const player_division = data.event.data as PlayerDivision;
            await db
              .delete(playerDivisionTable)
              .where(
                and(
                  eq(playerDivisionTable.player_id, String(player_division.player_id + data.tournament.uuid)),
                  eq(playerDivisionTable.division_id, String(player_division.division_id + data.tournament.uuid)),
                  eq(playerDivisionTable.tournament_id, data.tournament.uuid)
                )
              );
            break;
          case "group":
            const group = data.event.data as Group;
            await db
              .delete(groupTable)
              .where(
                and(
                  eq(groupTable.id, String(group.id + data.tournament.uuid)),
                  eq(groupTable.division_id, String(group.division_id + data.tournament.uuid))
                )
              );
            break;
          case "group_player":
            const group_player = data.event.data as GroupPlayer;
            await db
              .delete(groupPlayerTable)
              .where(
                and(
                  eq(groupPlayerTable.player_id, String(group_player.group_id + data.tournament.uuid)),
                  eq(groupPlayerTable.group_id, String(group_player.group_id + data.tournament.uuid))
                )
              );
            break;
          case "match":
            const match = data.event.data as Match;
            await db
              .delete(matchTable)
              .where(
                and(
                  eq(matchTable.id, String(match.id + data.tournament.uuid)),
                  eq(matchTable.division_id, String(match.division_id + data.tournament.uuid)),
                  eq(matchTable.group_id, String(match.group_id + data.tournament.uuid))
                )
              );
            break;
        }
        break;
      default:
        throw new Error("Invalid sync type");
        break;
    }
  } catch (error) {
    console.error("Error saving to database:", error);
    throw new Error("Failed to save to database");
  } finally {
    console.log("Data saved to database");
    await fetch(`${process.env.WEBSOCKET_REST_URL}/refetch` || "", {
      method: "GET",
    });
  }
}
