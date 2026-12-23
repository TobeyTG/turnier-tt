import { createHash } from "node:crypto";
import { and, eq, gt, isNotNull, lt, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { isSyncClient } from "@/auth";
import { tournamentOwnerTable, tournamentTable } from "@/db/schema";

const db = drizzle(process.env.DATABASE_URL!);

const MAX_REQUESTS_PER_MINUTE = 300;
const MAX_BODY = 4 * 1024 * 1024;
/** Rows one tournament may send in its lifetime on an open server; a large one needs about 20 000. */
const MAX_ROWS = 300_000;
/** After this long without a sync, a tournament no longer takes up its address. */
const ACTIVE = 24 * 60 * 60_000;
/** One computer may go on to its next tournament the same day. */
const MAX_PER_APP = 3;

const refuse = (status: number, error: string) => Response.json({ error }, { status });

/** The last entry is the one our own proxy appended. An IPv6 line owns a whole /64, so that counts as one. */
export function clientIp(headers: Headers) {
  const ip = (headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local").replace(/^::ffff:(?=\d+\.)/i, "");
  if (!ip.includes(":")) return ip;
  const [left, right] = ip.split("::").map((half) => half.split(":").filter(Boolean));
  const gap = right ? Array(Math.max(0, 8 - left.length - right.length)).fill("0") : [];
  return [...left, ...gap, ...(right ?? [])]
    .slice(0, 4)
    .map((group) => parseInt(group, 16).toString(16))
    .join(":");
}

// ponytail: in-memory per process; move to the database if the site ever runs on several instances.
let minute = 0;
const requests = new Map<string, number>();

function tooMany(ip: string) {
  const now = Math.floor(Date.now() / 60_000);
  if (now !== minute) requests.clear();
  minute = now;
  const count = (requests.get(ip) ?? 0) + 1;
  requests.set(ip, count);
  return count > MAX_REQUESTS_PER_MINUTE;
}

/** Rate limit and, on servers that set one, the access key. Returns the refusal, if any. */
export function checkClient(request: Request) {
  if (tooMany(clientIp(request.headers))) return refuse(429, "Zu viele Anfragen. Gleich geht es weiter.");
  if (!isSyncClient(request.headers.get("authorization")))
    return refuse(401, "Dieser Server verlangt einen Zugangsschlüssel, und der eingetragene passt nicht.");
}

/** The JSON body, or undefined when it is too large or no JSON. */
export async function readBody(request: Request): Promise<unknown> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of request.body ?? []) {
    size += chunk.length;
    if (size > MAX_BODY) return undefined;
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    return undefined;
  }
}

/**
 * A tournament's uuid is public, so it belongs to whoever synced it first: the app sends a secret it
 * made up itself. "claim" takes a tournament nobody owns yet, "test" only says whether that would work.
 */
export async function checkOwner(request: Request, uuid: string, mode: "claim" | "test" | "owned", rows = 0) {
  const secret = request.headers.get("x-tournament-secret") ?? "";
  const open = !process.env.LIVE_SYNC_TOKEN;
  const hash = createHash("sha256").update(secret).digest("hex");
  const ip = clientIp(request.headers);

  return db.transaction(async (tx) => {
    const own = eq(tournamentOwnerTable.tournament_id, uuid);
    let [owner] = await tx.select().from(tournamentOwnerTable).where(own);
    if (!/^[0-9a-f]{64}$/.test(secret)) {
      // Up to v0.1.0 the app has no secret; the server's key vouches for it until a newer one claims.
      if (!open && !owner) return undefined;
      return refuse(401, "Bitte Turnier-TT auf die neueste Version aktualisieren.");
    }
    if (!owner?.ip) {
      // Two first syncs from one address must not both find it free.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${ip}))`);
      [owner] = await tx.select().from(tournamentOwnerTable).where(own);
    }
    if (owner && owner.secret_hash !== hash)
      return refuse(403, "Dieses Turnier wird schon von einem anderen Rechner übertragen.");
    if (!owner) {
      if (mode === "owned") return refuse(404, "Dieses Turnier wurde noch nicht übertragen.");
      const [existing] = await tx.select().from(tournamentTable).where(eq(tournamentTable.uuid, uuid));
      if (open && existing)
        return refuse(403, "Dieses Turnier stammt aus einer älteren Version und ist hier gesperrt.");
    }
    if (open && !owner?.ip && mode !== "owned") {
      const stale = new Date(Date.now() - ACTIVE);
      const others = await tx
        .select()
        .from(tournamentOwnerTable)
        .where(and(eq(tournamentOwnerTable.ip, ip), gt(tournamentOwnerTable.last_sync, stale)));
      if (others.length >= MAX_PER_APP || others.some((other) => other.secret_hash !== hash))
        return refuse(409, "Von diesem Internetanschluss überträgt heute schon ein anderer Rechner ein Turnier.");
      await tx
        .update(tournamentOwnerTable)
        .set({ ip: null })
        .where(and(isNotNull(tournamentOwnerTable.ip), lt(tournamentOwnerTable.last_sync, stale)));
    }
    if (mode !== "claim") return undefined;
    if (open && (owner?.rows ?? 0) + rows > MAX_ROWS)
      return refuse(413, "Dieses Turnier hat zu viele Daten übertragen.");
    await tx
      .insert(tournamentOwnerTable)
      .values({ tournament_id: uuid, secret_hash: hash, ip: open ? ip : null })
      .onConflictDoUpdate({
        target: tournamentOwnerTable.tournament_id,
        set: { last_sync: new Date(), ...(open && !owner?.ip && { ip }) },
      });
    return undefined;
  });
}

/** Only what was saved counts, or a failing upload would use up the limit by itself. */
export async function countRows(uuid: string, rows: number) {
  await db
    .update(tournamentOwnerTable)
    .set({ rows: sql`${tournamentOwnerTable.rows} + ${rows}` })
    .where(eq(tournamentOwnerTable.tournament_id, uuid));
}

export async function isKnown(uuid: string) {
  return (await db.$count(tournamentTable, eq(tournamentTable.uuid, uuid))) > 0;
}

/** The tournament is gone from Live: its address may sync another one. The secret stays, so nobody else takes it over. */
export async function releaseAddress(uuid: string) {
  await db.update(tournamentOwnerTable).set({ ip: null, rows: 0 }).where(eq(tournamentOwnerTable.tournament_id, uuid));
}
