"use server";
import { drizzle } from "drizzle-orm/node-postgres";
import {
  divisionTable,
  groupPlayerTable,
  groupTable,
  matchSetTable,
  matchTable,
  playerDivisionTable,
  playerTable,
  teamGameTable,
  tournamentTable,
} from "@/db/schema";
import { and, eq, inArray, isNotNull, or } from "drizzle-orm";
import { unsetBrackets } from "@/utils/matchUtils";
const db = drizzle(process.env.DATABASE_URL!);

// What the public pages may see of a player: no birth year, no gender.
const publicPlayer = {
  id: playerTable.id,
  first_name: playerTable.first_name,
  last_name: playerTable.last_name,
  club: playerTable.club,
  ttr: playerTable.ttr,
  tournament_id: playerTable.tournament_id,
};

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
    .select({ player: publicPlayer, player_division: playerDivisionTable })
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
    .select({ player: publicPlayer, group_player: groupPlayerTable })
    .from(playerTable)
    .leftJoin(groupPlayerTable, eq(groupPlayerTable.player_id, playerTable.id))
    .where(and(eq(groupPlayerTable.group_id, group_id)));

  return players;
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
    }),
  );

  return groupsWithPlayers;
}

export async function getPlayersByGroupId(group_id: string) {
  const players = await db
    .select({ player: publicPlayer, group_player: groupPlayerTable })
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
    }),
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
      const [sets, player1, player2, games] = await Promise.all([
        db.select().from(matchSetTable).where(eq(matchSetTable.match_id, match.id)),
        db.select(publicPlayer).from(playerTable).where(eq(playerTable.id, match.player1!)),
        db.select(publicPlayer).from(playerTable).where(eq(playerTable.id, match.player2!)),
        db.select().from(teamGameTable).where(eq(teamGameTable.match_id, match.id)).orderBy(teamGameTable.number),
      ]);

      return {
        match,
        player1: player1[0],
        player2: player2[0],
        group: group[0],
        sets,
        games,
      };
    }),
  );

  return matchData;
}

export async function getKoMatchesByDivisionID(division_id: string) {
  const matches = await db
    .select()
    .from(matchTable)
    .where(and(eq(matchTable.division_id, division_id), eq(matchTable.match_type, "ko")));
  if (unsetBrackets(matches).size > 0) return [];
  const matchData = await Promise.all(
    matches.map(async (match) => {
      const [sets, player1, player2, games] = await Promise.all([
        db.select().from(matchSetTable).where(eq(matchSetTable.match_id, match.id)),
        db.select(publicPlayer).from(playerTable).where(eq(playerTable.id, match.player1!)),
        db.select(publicPlayer).from(playerTable).where(eq(playerTable.id, match.player2!)),
        db.select().from(teamGameTable).where(eq(teamGameTable.match_id, match.id)).orderBy(teamGameTable.number),
      ]);

      return {
        match,
        player1: player1[0],
        player2: player2[0],
        sets,
        games,
      };
    }),
  );

  return matchData;
}

/** Matches being played right now: called to a table and not finished, with players and class. */
export async function getRunningMatches(tournament_id: string) {
  const rows = await db
    .select({ match: matchTable, division: divisionTable })
    .from(matchTable)
    .innerJoin(divisionTable, eq(matchTable.division_id, divisionTable.id))
    .where(
      and(eq(divisionTable.tournament_id, tournament_id), eq(matchTable.done, false), isNotNull(matchTable.table_name)),
    );
  const ids = rows.flatMap(({ match }) => [match.player1, match.player2]).filter((id): id is string => !!id);
  const players = ids.length ? await db.select(publicPlayer).from(playerTable).where(inArray(playerTable.id, ids)) : [];
  const byId = new Map(players.map((player) => [player.id, player]));
  return rows
    .map(({ match, division }) => ({
      table: match.table_name!,
      division: division.name,
      player1: match.player1 ? byId.get(match.player1) : undefined,
      player2: match.player2 ? byId.get(match.player2) : undefined,
    }))
    .toSorted((a, b) => a.table.localeCompare(b.table, "de", { numeric: true }));
}

export async function getTournamentPlayers(tournament_id: string) {
  return db.select(publicPlayer).from(playerTable).where(eq(playerTable.tournament_id, tournament_id));
}

/** Every match of one player in the tournament, as a partner too, in the order they come. */
export async function getPlayerMatches(tournament_id: string, player_id: string) {
  const [player] = await db.select(publicPlayer).from(playerTable).where(eq(playerTable.id, player_id));
  if (!player || player.tournament_id !== tournament_id) return undefined;
  const entries = await db
    .select()
    .from(playerDivisionTable)
    .where(
      and(
        eq(playerDivisionTable.tournament_id, tournament_id),
        or(eq(playerDivisionTable.player_id, player_id), eq(playerDivisionTable.partner_id, player_id)),
      ),
    );
  const ids = [...new Set(entries.map((e) => e.player_id))];
  if (ids.length === 0) return { player, matches: [] };
  const rows = await db
    .select({ match: matchTable, division: divisionTable })
    .from(matchTable)
    .innerJoin(divisionTable, eq(matchTable.division_id, divisionTable.id))
    .where(
      and(
        eq(divisionTable.tournament_id, tournament_id),
        or(inArray(matchTable.player1, ids), inArray(matchTable.player2, ids)),
      ),
    );
  const divisions = [...new Set(rows.map(({ division }) => division.id))];
  const firstRounds = divisions.length
    ? await db
        .select()
        .from(matchTable)
        .where(and(inArray(matchTable.division_id, divisions), eq(matchTable.round, 1), eq(matchTable.done, false)))
    : [];
  const unset = unsetBrackets(firstRounds);
  const visible = rows.filter(({ match }) => match.match_type !== "ko" || !unset.has(match.division_id));
  const matches = await Promise.all(
    visible.map(async ({ match, division }) => {
      const [sets, player1, player2, games] = await Promise.all([
        db.select().from(matchSetTable).where(eq(matchSetTable.match_id, match.id)),
        db
          .select(publicPlayer)
          .from(playerTable)
          .where(eq(playerTable.id, match.player1 ?? "")),
        db
          .select(publicPlayer)
          .from(playerTable)
          .where(eq(playerTable.id, match.player2 ?? "")),
        db.select().from(teamGameTable).where(eq(teamGameTable.match_id, match.id)).orderBy(teamGameTable.number),
      ]);
      return { match, division: division.name, player1: player1[0], player2: player2[0], sets, games };
    }),
  );
  return {
    player,
    matches: matches.toSorted(
      (a, b) =>
        Number(a.match.done) - Number(b.match.done) ||
        Number(!a.match.table_name) - Number(!b.match.table_name) ||
        (a.match.round ?? 0) - (b.match.round ?? 0),
    ),
  };
}
