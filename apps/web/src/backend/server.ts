"use server";
import "dotenv/config";
import { drizzle } from "drizzle-orm/node-postgres";
import {
  divisionTable,
  groupPlayerTable,
  groupTable,
  matchSetTable,
  matchTable,
  playerDivisionTable,
  playerTable,
  tournamentTable,
} from "@/db/schema";
import { eq, and } from "drizzle-orm";
const db = drizzle(process.env.DATABASE_URL!);

export async function fetchDivisions(tournament_id: string) {
  const divisions = await db.select().from(divisionTable).where(eq(divisionTable.tournament_id, tournament_id));
  return divisions;
}

export async function getDivision(id: string) {
  const division = await db.select().from(divisionTable).where(eq(divisionTable.id, id));
  return division[0];
}

export async function fetchTournaments() {
  const tournaments = await db.select().from(tournamentTable);
  return tournaments;
}

export async function getTournament(id: string) {
  const tournament = await db.select().from(tournamentTable).where(eq(tournamentTable.uuid, id));
  return tournament;
}

export async function getAllPlayersFromDivision(division_id: string) {
  const players = await db
    .select()
    .from(playerTable)
    .leftJoin(playerDivisionTable, eq(playerDivisionTable.player_id, playerTable.id))
    .where(and(eq(playerDivisionTable.division_id, division_id)));

  return players;
}

export async function getPlayerDivision() {
  const player_division = await db.select().from(playerDivisionTable);
  return player_division;
}

export async function getPlayersByGroup(group_id: string) {
  const players = await db
    .select()
    .from(playerTable)
    .leftJoin(groupPlayerTable, eq(groupPlayerTable.player_id, playerTable.id))
    .where(and(eq(groupPlayerTable.group_id, group_id)));

  return players;
}

export async function deleteAllData() {
  await db.delete(matchSetTable);
  await db.delete(groupPlayerTable);
  await db.delete(matchTable);
  await db.delete(groupTable);
  await db.delete(playerDivisionTable);
  await db.delete(playerTable);
  await db.delete(divisionTable);
  await db.delete(tournamentTable);
}

export async function getGroup(group_id: string) {
  const group = await db.select().from(groupTable).where(eq(groupTable.id, group_id));
  return group[0];
}

export async function getGroupsByDivisionId(division_id: string) {
  const groups = await db.select().from(groupTable).where(eq(groupTable.division_id, division_id));
  return groups;
}

export async function getGroupsWithDataByDivisionId(division_id: string) {
  const groups = await getGroupsByDivisionId(division_id);
  const groupsWithPlayers = await Promise.all(
    groups.map(async (group) => {
      const players = await getPlayersByGroup(group.id);
      const matches = await getMatchesByGroup(group.id);
      return { group: group, players, matches };
    })
  );

  return groupsWithPlayers;
}

export async function getPlayersByGroupId(group_id: string) {
  const players = await db
    .select()
    .from(playerTable)
    .leftJoin(groupPlayerTable, eq(groupPlayerTable.player_id, playerTable.id))
    .where(and(eq(groupPlayerTable.group_id, group_id)));

  return players;
}

export async function getGroupsAndPlayers(division_id: string) {
  const groups = await db.select().from(groupTable).where(eq(groupTable.division_id, division_id));
  const groupsWithPlayers = await Promise.all(
    groups.map(async (group) => {
      const players = await getPlayersByGroup(group.id);
      return { ...group, players };
    })
  );

  return groupsWithPlayers;
}

export async function getMatchesByGroup(group_id: string) {
  const [group, matches] = await Promise.all([
    db.select().from(groupTable).where(eq(groupTable.id, group_id)),
    db.select().from(matchTable).where(eq(matchTable.group_id, group_id)),
  ]);
  const matchData = await Promise.all(
    matches.map(async (match) => {
      const [sets, player1, player2] = await Promise.all([
        db.select().from(matchSetTable).where(eq(matchSetTable.match_id, match.id)),
        db.select().from(playerTable).where(eq(playerTable.id, match.player1!)),
        db.select().from(playerTable).where(eq(playerTable.id, match.player2!)),
      ]);

      return {
        match,
        player1: player1[0],
        player2: player2[0],
        group: group[0],
        sets,
      };
    })
  );

  return matchData;
}

export async function getKoMatchesByDivisionID(division_id: string) {
  const matches = await db
    .select()
    .from(matchTable)
    .where(and(eq(matchTable.division_id, division_id), eq(matchTable.match_type, "ko")));
  const matchData = await Promise.all(
    matches.map(async (match) => {
      const [sets, player1, player2] = await Promise.all([
        db.select().from(matchSetTable).where(eq(matchSetTable.match_id, match.id)),
        db.select().from(playerTable).where(eq(playerTable.id, match.player1!)),
        db.select().from(playerTable).where(eq(playerTable.id, match.player2!)),
      ]);

      return {
        match,
        player1: player1[0],
        player2: player2[0],
        sets,
      };
    })
  );

  return matchData;
}
