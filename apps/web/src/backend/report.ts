"use server";
import { and, eq, inArray, isNotNull, or } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { headers } from "next/headers";
import {
  divisionTable,
  matchTable,
  playerDivisionTable,
  playerPinTable,
  playerTable,
  reportTable,
  tournamentTable,
} from "@/db/schema";
import { checkSets, formatSets, type SetScore, winSets } from "@/utils/score";

const db = drizzle(process.env.DATABASE_URL!);

// ponytail: in-memory per process; move to the database if the site ever runs on several instances.
const failures = new Map<string, number[]>();
const WINDOW = 10 * 60_000;
// High, because every phone on the hall's Wi-Fi shares one address. Guessing one given PIN out
// of 900 000 at 50 tries per 10 minutes still takes months.
const MAX_FAILURES = 50;

// Even spread over many addresses, guessing stops after this many misses per tournament.
const MAX_TOURNAMENT_FAILURES = 500;

function recent(key: string) {
  const list = (failures.get(key) ?? []).filter((at) => at > Date.now() - WINDOW);
  if (list.length) failures.set(key, list);
  else failures.delete(key);
  return list;
}

async function blocked(tournamentId: string) {
  // The last entry is the one our own proxy appended; earlier ones are whatever the client sent.
  const ip = (await headers()).get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local";
  const keys = [`ip:${ip}`, `t:${tournamentId}`];
  return {
    blocked: recent(keys[0]).length >= MAX_FAILURES || recent(keys[1]).length >= MAX_TOURNAMENT_FAILURES,
    fail: () => {
      for (const key of keys) failures.set(key, [...recent(key), Date.now()]);
    },
  };
}

export type MatchView = {
  id: string;
  table: string;
  division: string;
  names: [string, string];
  side: 1 | 2;
  winSets: number;
  points: number;
  report: { result: string; side: number; confirmed: boolean } | null;
};

type Lookup = { error: string } | { you: string; match: MatchView | null };

const fullName = (p?: { first_name: string; last_name: string }) => (p ? `${p.first_name} ${p.last_name}` : "offen");

async function lookup(tournamentId: string, pin: string): Promise<Lookup> {
  const limit = await blocked(tournamentId);
  if (limit.blocked) return { error: "Zu viele falsche PINs. Versuch es in ein paar Minuten noch einmal." };
  const [tournament] = await db.select().from(tournamentTable).where(eq(tournamentTable.uuid, tournamentId));
  if (!tournament?.self_scoring) return { error: "Bei diesem Turnier meldet der Turniertisch die Ergebnisse." };
  const [row] = await db
    .select({ player: playerTable })
    .from(playerPinTable)
    .innerJoin(playerTable, eq(playerTable.id, playerPinTable.player_id))
    .where(and(eq(playerPinTable.tournament_id, tournamentId), eq(playerPinTable.pin, pin.trim())));
  if (!row) {
    limit.fail();
    return { error: "Diese PIN gibt es nicht." };
  }
  const you = row.player.id;
  const pairs = await db
    .select({ player_id: playerDivisionTable.player_id })
    .from(playerDivisionTable)
    .where(eq(playerDivisionTable.partner_id, you));
  const entries = [you, ...pairs.map((p) => p.player_id)];
  const [found] = await db
    .select({ match: matchTable, division: divisionTable })
    .from(matchTable)
    .innerJoin(divisionTable, eq(matchTable.division_id, divisionTable.id))
    .where(
      and(
        eq(divisionTable.tournament_id, tournamentId),
        eq(matchTable.done, false),
        isNotNull(matchTable.table_name),
        or(inArray(matchTable.player1, entries), inArray(matchTable.player2, entries)),
      ),
    );
  // Team matches are entered game by game on the Spielbericht, not as one result.
  if (!found || found.division.division_type === "team") return { you: fullName(row.player), match: null };

  const { match, division } = found;
  const sides = [match.player1, match.player2].filter((id): id is string => !!id);
  const partners = await db
    .select({ player_id: playerDivisionTable.player_id, partner_id: playerDivisionTable.partner_id })
    .from(playerDivisionTable)
    .where(and(eq(playerDivisionTable.division_id, division.id), inArray(playerDivisionTable.player_id, sides)));
  const partnerOf = new Map(partners.map((p) => [p.player_id, p.partner_id]));
  const ids = [...sides, ...partners.flatMap((p) => (p.partner_id ? [p.partner_id] : []))];
  const people = new Map(
    (await db.select().from(playerTable).where(inArray(playerTable.id, ids))).map((p) => [p.id, p]),
  );
  const name = (id: string | null) => {
    if (!id) return "offen";
    const partner = partnerOf.get(id);
    return [fullName(people.get(id)), partner && fullName(people.get(partner))].filter(Boolean).join(" / ");
  };
  const [report] = await db.select().from(reportTable).where(eq(reportTable.match_id, match.id));
  return {
    you: fullName(row.player),
    match: {
      id: match.id,
      table: match.table_name!,
      division: division.name,
      names: [name(match.player1), name(match.player2)],
      side: match.player1 && entries.includes(match.player1) ? 1 : 2,
      winSets: winSets(division.win_sets, match.match_type === "ko"),
      points: 11,
      report: report ? { result: report.result, side: report.side, confirmed: report.confirmed } : null,
    },
  };
}

export async function findMatch(tournamentId: string, pin: string) {
  return lookup(tournamentId, pin);
}

/** Your side reports the result; it waits for the other side to confirm. */
export async function reportResult(tournamentId: string, pin: string, matchId: string, sets: SetScore[]) {
  const found = await lookup(tournamentId, pin);
  if ("error" in found) return found;
  const match = found.match;
  if (!match || match.id !== matchId) return { error: "Das Spiel läuft nicht mehr." };
  if (match.report?.confirmed) return { error: "Das Ergebnis ist schon bestätigt." };
  const check = checkSets(sets, match.winSets, match.points);
  if ("error" in check) return check;
  const values = {
    match_id: match.id,
    tournament_id: tournamentId,
    local_id: Number(match.id.slice(0, -tournamentId.length)),
    result: formatSets(sets),
    side: match.side,
    confirmed: false,
  };
  await db
    .insert(reportTable)
    .values(values)
    .onConflictDoUpdate({ target: reportTable.match_id, set: { ...values, created_at: new Date() } });
  return lookup(tournamentId, pin);
}

/** The other side confirms the reported result, or turns it down so it can be entered again. */
export async function answerReport(tournamentId: string, pin: string, matchId: string, accept: boolean) {
  const found = await lookup(tournamentId, pin);
  if ("error" in found) return found;
  const match = found.match;
  if (!match || match.id !== matchId || !match.report) return { error: "Es gibt kein Ergebnis zu bestätigen." };
  if (match.report.side === match.side) return { error: "Bestätigen muss die Gegenseite, mit ihrer PIN." };
  if (accept) await db.update(reportTable).set({ confirmed: true }).where(eq(reportTable.match_id, match.id));
  else await db.delete(reportTable).where(eq(reportTable.match_id, match.id));
  return lookup(tournamentId, pin);
}
