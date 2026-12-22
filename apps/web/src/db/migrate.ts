// The deploy's schema update: `bun src/db/migrate.ts` (the `migrate` image runs it).
import { Client } from "pg";

const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
// Older sites could store a replayed registration twice; the unique keys need those repeats gone.
for (const [table, key] of [
  ["player_division", ["player_id", "division_id"]],
  ["group_player", ["player_id", "group_id"]],
] as const) {
  const { rows } = await client.query("SELECT to_regclass($1) AS t", [table]);
  if (!rows[0].t) continue;
  const same = key.map((column) => `a.${column} = b.${column}`).join(" AND ");
  const { rowCount } = await client.query(
    `DELETE FROM "${table}" a USING "${table}" b WHERE a.ctid > b.ctid AND ${same}`,
  );
  if (rowCount) console.log(`${table}: removed ${rowCount} duplicate rows`);
}
await client.end();

// drizzle-kit exits 0 even when a statement fails or a question needs a terminal: judge by its output.
const push = Bun.spawn(["bun", "--bun", "drizzle-kit", "push"], { stdout: "pipe", stderr: "pipe", stdin: "ignore" });
const output = (await new Response(push.stdout).text()) + (await new Response(push.stderr).text());
console.log(output);
if ((await push.exited) !== 0 || /\berror\b/i.test(output)) {
  console.error("Schema update failed: the site must not start on this database.");
  process.exit(1);
}
