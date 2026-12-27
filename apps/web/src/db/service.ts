import { getTableColumns, inArray, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import type { PgTable } from "drizzle-orm/pg-core";
import { notifyClients } from "@/backend/live";
import { sendCalls } from "@/backend/push";
import type { SyncEvent, SyncType } from "@/types/client";
import { type Call, newCalls } from "@/utils/calls";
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

const db = drizzle(process.env.DATABASE_URL!);
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Row = Record<string, unknown>;

/** `ids` are the app's local ids; Live appends the tournament's uuid to make them unique. */
const TABLES: Record<string, { table: PgTable; key: string[]; ids: string[] }> = {
  tournament: { table: tournamentTable, key: ["uuid"], ids: [] },
  division: { table: divisionTable, key: ["id"], ids: ["id"] },
  player: { table: playerTable, key: ["id"], ids: ["id"] },
  player_division: {
    table: playerDivisionTable,
    key: ["player_id", "division_id"],
    ids: ["player_id", "division_id", "partner_id"],
  },
  group: { table: groupTable, key: ["id"], ids: ["id", "division_id"] },
  group_player: { table: groupPlayerTable, key: ["player_id", "group_id"], ids: ["player_id", "group_id"] },
  match: {
    table: matchTable,
    key: ["id"],
    ids: ["id", "player1", "player2", "division_id", "group_id", "winner"],
  },
  set: { table: matchSetTable, key: ["id"], ids: ["id", "match_id"] },
  team_game: { table: teamGameTable, key: ["id"], ids: ["id", "match_id"] },
};

/** All of the events or none, in their order. Safe to repeat. */
export async function saveToDb({ uuid, events }: SyncType) {
  try {
    const calls = await db.transaction(async (tx) => {
      // A request the app repeats waits here and then finds the tables already set: nobody is called twice.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${uuid}))`);
      const calls: Call[] = [];
      for (const run of runs(events.filter((e) => !isOtherTournament(e, uuid))))
        calls.push(...(await saveRun(tx, uuid, run)));
      return calls;
    });
    void sendCalls(uuid, calls);
  } catch (error) {
    console.error("Error saving to database:", error);
    throw new Error("Failed to save to database", { cause: error });
  } finally {
    notifyClients();
  }
}

/** Only the uuid the sender owns may be written, whatever the row says. */
const isOtherTournament = ({ destination_table, data }: SyncEvent, uuid: string) =>
  destination_table === "tournament" && data.uuid !== uuid;

/** Neighbouring events that fit in one statement: same table, all writes or all deletes. */
function runs(events: SyncEvent[]) {
  const result: SyncEvent[][] = [];
  for (const event of events) {
    const last = result.at(-1)?.[0];
    const fits =
      last?.destination_table === event.destination_table && (last.method === "DELETE") === (event.method === "DELETE");
    if (fits) result.at(-1)!.push(event);
    else result.push([event]);
  }
  return result;
}

/** Returns the matches it brought to a table. */
async function saveRun(tx: Tx, uuid: string, events: SyncEvent[]): Promise<Call[]> {
  const { destination_table: name, method } = events[0];
  const target = Object.hasOwn(TABLES, name) ? TABLES[name] : undefined;
  if (!target) {
    // Refusing a table from a newer app would hold up every later change.
    console.warn(`Ignoring unknown table ${name}`);
    return [];
  }
  const { table, key, ids } = target;
  const columns = getTableColumns(table);
  // Postgres refuses an upsert that touches the same row twice.
  const byKey = new Map<string, Row>();
  for (const { data } of events) {
    const row: Row = { ...data };
    for (const id of ids) row[id] = row[id] ? `${row[id]}${uuid}` : null;
    if (columns.tournament_id) row.tournament_id = uuid;
    if (name === "player") row.gender ||= "";
    byKey.set(key.map((k) => row[k]).join(), row);
  }
  const rows = [...byKey.values()];
  const keyColumns = key.map((k) => columns[k]);

  if (method === "DELETE") {
    const keys = rows.map(
      (row) =>
        sql`(${sql.join(
          key.map((k) => sql`${row[k]}`),
          sql`, `,
        )})`,
    );
    await tx.delete(table).where(sql`(${sql.join(keyColumns, sql`, `)}) in (${sql.join(keys, sql`, `)})`);
    return [];
  }

  const written = new Set(rows.flatMap(Object.keys));
  const set = Object.fromEntries(
    Object.entries(columns)
      .filter(([column]) => written.has(column) && !key.includes(column))
      .map(([column, { name }]) => [column, sql`excluded.${sql.identifier(name)}`]),
  );
  let calls: Call[] = [];
  if (name === "match") {
    const before = await tx
      .select()
      .from(matchTable)
      .where(
        inArray(
          matchTable.id,
          rows.map((row) => row.id as string),
        ),
      );
    calls = newCalls(rows as Parameters<typeof newCalls>[0], before);
    // A report was about the two who played; after a swap in the bracket others do.
    const swapped = before.filter(({ id, player1, player2 }) => {
      const row = byKey.get(id)!;
      return row.player1 !== player1 || row.player2 !== player2;
    });
    if (swapped.length)
      await tx.delete(reportTable).where(
        inArray(
          reportTable.match_id,
          swapped.map((m) => m.id),
        ),
      );
  }
  const insert = tx.insert(table).values(rows);
  await (Object.keys(set).length
    ? insert.onConflictDoUpdate({ target: keyColumns, set })
    : insert.onConflictDoNothing());

  if (name === "player") {
    const pins = rows
      .filter((row) => row.pin)
      .map((row) => ({ player_id: row.id as string, tournament_id: uuid, pin: row.pin as string }));
    if (pins.length)
      await tx
        .insert(playerPinTable)
        .values(pins)
        .onConflictDoUpdate({ target: playerPinTable.player_id, set: { pin: sql`excluded.pin` } });
  }
  if (name === "match") {
    const done = rows.filter((row) => row.done).map((row) => row.id as string);
    if (done.length) await tx.delete(reportTable).where(inArray(reportTable.match_id, done));
  }
  return calls;
}
