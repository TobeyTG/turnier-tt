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
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { playedBy } from "@/backend/playerMatches";
import type { Match } from "@/types/server";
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

type Entry = { id: string | null; division_id: string };

/** Looks up who stands for a player's id in a class: in a doubles class with the partner. */
async function findEntries(entries: Entry[]) {
  const ids = [...new Set(entries.flatMap(({ id }) => id ?? []))];
  const pairs = await db
    .select()
    .from(playerDivisionTable)
    .where(
      and(
        inArray(playerDivisionTable.player_id, ids),
        inArray(playerDivisionTable.division_id, [...new Set(entries.map((entry) => entry.division_id))]),
        isNotNull(playerDivisionTable.partner_id),
      ),
    );
  const players = await db
    .select(publicPlayer)
    .from(playerTable)
    .where(inArray(playerTable.id, [...ids, ...pairs.map((pair) => pair.partner_id!)]));
  const byId = new Map(players.map((player) => [player.id, player]));
  const partners = new Map(pairs.map((pair) => [`${pair.division_id} ${pair.player_id}`, pair.partner_id!]));
  return ({ id, division_id }: Entry) => {
    const player = byId.get(id ?? "");
    return player && { ...player, partner: byId.get(partners.get(`${division_id} ${id}`) ?? "") };
  };
}

/** All matches at once: a live update makes every open page load again. */
async function withDetails(matches: Match[]) {
  const ids = matches.map((match) => match.id);
  const [sets, games, entry] = await Promise.all([
    db.select().from(matchSetTable).where(inArray(matchSetTable.match_id, ids)),
    db.select().from(teamGameTable).where(inArray(teamGameTable.match_id, ids)).orderBy(teamGameTable.number),
    findEntries(
      matches.flatMap(({ player1, player2, division_id }) => [player1, player2].map((id) => ({ id, division_id }))),
    ),
  ]);
  const setsOf = Map.groupBy(sets, (set) => set.match_id);
  const gamesOf = Map.groupBy(games, (game) => game.match_id);
  return matches.map((match) => ({
    match,
    player1: entry({ id: match.player1, division_id: match.division_id }),
    player2: entry({ id: match.player2, division_id: match.division_id }),
    sets: setsOf.get(match.id) ?? [],
    games: gamesOf.get(match.id) ?? [],
  }));
}

export async function fetchDivisions(tournament_id: string) {
  const divisions = await db.select().from(divisionTable).where(eq(divisionTable.tournament_id, tournament_id));
  return divisions;
}

export async function getDivision(id: string) {
  const division = await db.select().from(divisionTable).where(eq(divisionTable.id, id));
  // Not undefined: TanStack Query takes that for an error and tries again.
  if (!division[0]) return null;
  const types = await db
    .selectDistinct({ type: matchTable.match_type })
    .from(matchTable)
    .where(eq(matchTable.division_id, id));
  return { ...division[0], koOnly: types.length === 1 && types[0].type === "ko" };
}

export async function fetchTournaments() {
  const tournaments = await db.select().from(tournamentTable);
  return tournaments;
}

export async function getTournament(id: string) {
  const tournament = await db.select().from(tournamentTable).where(eq(tournamentTable.uuid, id));
  return tournament;
}

/** Who is entered in the class; a pair is one entry. */
export async function getAllPlayersFromDivision(division_id: string) {
  const entries = await db
    .select({ id: playerDivisionTable.player_id, division_id: playerDivisionTable.division_id })
    .from(playerDivisionTable)
    .where(eq(playerDivisionTable.division_id, division_id));
  const entry = await findEntries(entries);
  return entries.flatMap((row) => entry(row) ?? []);
}

export async function getGroupsWithDataByDivisionId(division_id: string) {
  const groups = await db.select().from(groupTable).where(eq(groupTable.division_id, division_id));
  const ids = groups.map((group) => group.id);
  const [members, matches] = await Promise.all([
    db.select().from(groupPlayerTable).where(inArray(groupPlayerTable.group_id, ids)),
    db.select().from(matchTable).where(inArray(matchTable.group_id, ids)),
  ]);
  const [entry, detailed] = await Promise.all([
    findEntries(members.map((member) => ({ id: member.player_id, division_id }))),
    withDetails(matches),
  ]);
  return groups.map((group) => ({
    group,
    players: members
      .filter((member) => member.group_id === group.id)
      .flatMap((member) => entry({ id: member.player_id, division_id }) ?? []),
    matches: detailed.filter(({ match }) => match.group_id === group.id),
  }));
}

export async function getKoMatchesByDivisionID(division_id: string) {
  const matches = await db
    .select()
    .from(matchTable)
    .where(and(eq(matchTable.division_id, division_id), eq(matchTable.match_type, "ko")));
  if (unsetBrackets(matches).size > 0) return [];
  return withDetails(matches);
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
  const entry = await findEntries(
    rows.flatMap(({ match: { player1, player2, division_id } }) =>
      [player1, player2].map((id) => ({ id, division_id })),
    ),
  );
  return rows
    .map(({ match, division }) => ({
      table: match.table_name!,
      division: division.name,
      player1: entry({ id: match.player1, division_id: division.id }),
      player2: entry({ id: match.player2, division_id: division.id }),
    }))
    .toSorted((a, b) => a.table.localeCompare(b.table, "de", { numeric: true }));
}

export async function getTournamentPlayers(tournament_id: string) {
  return db.select(publicPlayer).from(playerTable).where(eq(playerTable.tournament_id, tournament_id));
}

/** Every match of one player in the tournament, as a partner too, in the order they come. */
export async function getPlayerMatches(tournament_id: string, player_id: string) {
  const [player] = await db.select(publicPlayer).from(playerTable).where(eq(playerTable.id, player_id));
  if (!player || player.tournament_id !== tournament_id) return null;
  const rows = await db
    .select({ match: matchTable, division: divisionTable })
    .from(matchTable)
    .innerJoin(divisionTable, eq(matchTable.division_id, divisionTable.id))
    .where(and(eq(divisionTable.tournament_id, tournament_id), playedBy(db, player_id)));
  const divisions = [...new Set(rows.map(({ division }) => division.id))];
  const firstRounds = divisions.length
    ? await db
        .select()
        .from(matchTable)
        .where(and(inArray(matchTable.division_id, divisions), eq(matchTable.round, 1), eq(matchTable.done, false)))
    : [];
  const unset = unsetBrackets(firstRounds);
  const visible = rows.filter(({ match }) => match.match_type !== "ko" || !unset.has(match.division_id));
  const names = new Map(rows.map(({ division }) => [division.id, division.name]));
  const matches = (await withDetails(visible.map(({ match }) => match))).map((details) => ({
    ...details,
    division: names.get(details.match.division_id)!,
  }));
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
