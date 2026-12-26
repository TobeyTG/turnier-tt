import { createECDH, createHash } from "node:crypto";
import { and, eq, exists, gte, inArray, isNotNull, lt, notExists, or } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { sendNotification, setVapidDetails, WebPushError } from "web-push";
import {
  divisionTable,
  matchTable,
  playerDivisionTable,
  playerTable,
  pushSubscriptionTable,
  tournamentOwnerTable,
} from "@/db/schema";
import { type Call, withPartners } from "@/utils/calls";

const db = drizzle(process.env.DATABASE_URL!);

const HOUR = 60 * 60_000;
/** A call that reaches the phone later than this many seconds is no use any more. */
const TTL = 10 * 60;
/** Messages at once per tournament. */
const MAX_PARALLEL = 10;
/** A call still waiting to be sent after this long comes too late. */
const MAX_WAIT = 2 * 60_000;
/** 60 doubles at once with every place taken are 4800. Anyone may sync, so there has to be an end. */
const MAX_PER_MINUTE = 5000;

/** What browsers need to subscribe; undefined while push is not set up, or set up wrong. */
export const pushKey = readKeys();

function readKeys() {
  const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey, VAPID_SUBJECT: subject } = process.env;
  if (!publicKey && !privateKey) return undefined;
  try {
    setVapidDetails(subject ?? "", publicKey ?? "", privateKey ?? "");
    const pair = createECDH("prime256v1");
    pair.setPrivateKey(privateKey!, "base64url");
    if (pair.getPublicKey("base64url") !== publicKey) throw new Error("The two VAPID keys are not a pair.");
    return publicKey;
  } catch (error) {
    console.error(
      "Push is off, check VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT:",
      (error as Error).message,
    );
    return undefined;
  }
}

type Device = { endpoint: string; p256dh: string; auth: string };
type Message = { title: string; body: string; tag: string; url: string };

/** A queue per tournament, so none can hold up the others. */
const queues = new Map<string, { active: number; waiting: (() => void)[] }>();

async function inTurn(tournamentId: string, run: () => Promise<unknown>) {
  const queue = queues.get(tournamentId) ?? { active: 0, waiting: [] };
  queues.set(tournamentId, queue);
  const since = Date.now();
  if (queue.active < MAX_PARALLEL) queue.active++;
  else await new Promise<void>((resolve) => queue.waiting.push(resolve));
  try {
    if (Date.now() - since > MAX_WAIT) throw new Error("Waited too long");
    await run();
  } finally {
    const next = queue.waiting.shift();
    if (next) next();
    else if (--queue.active === 0) queues.delete(tournamentId);
  }
}

/** The push service no longer knows the address. */
export const isGone = (error: unknown) => error instanceof WebPushError && [404, 410].includes(error.statusCode);

/** Throws when the push service does not take the message. */
export async function send(tournamentId: string, device: Device, message: Message) {
  for (let retries = 3; ; retries--) {
    try {
      return await inTurn(tournamentId, () => sendOnce(device, message));
    } catch (error) {
      // Google may call a new address expired (410) for some seconds. A failing service may recover as quickly.
      const mayPass = isGone(error) || (error instanceof WebPushError && error.statusCode >= 500);
      if (!mayPass || retries === 0) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
  }
}

async function sendOnce({ endpoint, p256dh, auth }: Device, message: Message) {
  const answer = sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify(message), {
    TTL,
    urgency: "high",
    timeout: 10_000,
    // Replaces an earlier message about the same match that a phone without internet has not got yet.
    topic: createHash("sha256").update(message.tag).digest("base64url").slice(0, 32),
  });
  // web-push never answers when the connection breaks in the middle of a reply; that would keep the place forever.
  const giveUp = new Promise((_, reject) => setTimeout(reject, 15_000, new Error("No answer")));
  await Promise.race([answer, giveUp]);
}

export const playerUrl = (player: { id: string; tournament_id: string }) =>
  `/tournament/${player.tournament_id}/spieler/${encodeURIComponent(player.id)}`;

// ponytail: in-memory per process; move to the database if the site ever runs on several instances.
let minute = 0;
const sent = new Map<string, number>();

/** How many of `count` messages the tournament may still send this minute. */
function allowed(tournamentId: string, count: number) {
  const now = Math.floor(Date.now() / 60_000);
  if (now !== minute) sent.clear();
  minute = now;
  const before = sent.get(tournamentId) ?? 0;
  const granted = Math.min(count, MAX_PER_MINUTE - before);
  sent.set(tournamentId, before + granted);
  if (granted < count) console.warn(`Tournament ${tournamentId}: ${count - granted} calls not sent, too many`);
  return granted;
}

/** Never throws and nobody waits for it: a slow push service must not hold up the results. */
export async function sendCalls(tournamentId: string, calls: Call[]) {
  if (!pushKey || calls.length === 0) return;
  try {
    const divisionIds = [...new Set(calls.map((call) => call.division_id))];
    const [divisions, pairs] = await Promise.all([
      db.select().from(divisionTable).where(inArray(divisionTable.id, divisionIds)),
      db
        .select()
        .from(playerDivisionTable)
        .where(
          and(
            isNotNull(playerDivisionTable.partner_id),
            inArray(playerDivisionTable.division_id, divisionIds),
            inArray(playerDivisionTable.player_id, [...new Set(calls.flatMap((call) => call.sides))]),
          ),
        ),
    ]);
    const called = withPartners(calls, pairs);
    const devices = await db
      .select({ device: pushSubscriptionTable, player: playerTable })
      .from(pushSubscriptionTable)
      .innerJoin(playerTable, eq(playerTable.id, pushSubscriptionTable.player_id))
      .where(
        inArray(
          pushSubscriptionTable.player_id,
          called.flatMap(({ players }) => players),
        ),
      )
      .limit(MAX_PER_MINUTE);
    const byPlayer = Map.groupBy(devices, ({ player }) => player.id);
    const messages = called.flatMap(({ call, players }) => {
      const division = divisions.find(({ id }) => id === call.division_id)?.name;
      return players
        .flatMap((id) => byPlayer.get(id) ?? [])
        .map(({ device, player }) => ({
          device,
          message: {
            title: `Tisch ${call.table}: du bist dran`,
            // The name, because parents and coaches follow several players.
            body: `${player.first_name} ${player.last_name} · ${division}`,
            // A match moved to another table replaces its first message.
            tag: `${call.id}-${player.id}`,
            url: playerUrl(player),
          },
        }));
    });
    await Promise.all(
      messages.slice(0, allowed(tournamentId, messages.length)).map(async ({ device, message }) => {
        try {
          await send(tournamentId, device, message);
        } catch (error) {
          if (isGone(error))
            await db.delete(pushSubscriptionTable).where(
              and(
                eq(pushSubscriptionTable.endpoint, device.endpoint),
                // A brand-new address may only look expired.
                lt(pushSubscriptionTable.created_at, new Date(Date.now() - 60_000)),
              ),
            );
          else console.warn("Push not sent:", error instanceof WebPushError ? error.statusCode : error);
        }
      }),
    );
  } catch (error) {
    console.error("Error sending calls:", error);
  }
}

/**
 * Subscriptions go once the tournament is over: it was played, no class is still to come, and nothing was
 * synced for two days. One that never starts loses them after 30 days.
 */
export async function deleteOldSubscriptions() {
  const now = Date.now();
  const quiet = new Date(now - 48 * HOUR);
  const today = new Date(now).toISOString().slice(0, 10);
  const inTournament = db.select().from(divisionTable);
  const over = and(
    exists(
      db
        .select()
        .from(matchTable)
        .innerJoin(divisionTable, eq(divisionTable.id, matchTable.division_id))
        .where(
          and(
            eq(divisionTable.tournament_id, playerTable.tournament_id),
            // Not a bye: those are done as soon as the bracket is drawn.
            or(
              isNotNull(matchTable.table_name),
              and(
                matchTable.done,
                eq(matchTable.walkover, false),
                isNotNull(matchTable.player1),
                isNotNull(matchTable.player2),
              ),
            ),
          ),
        ),
    ),
    notExists(
      inTournament.where(
        and(eq(divisionTable.tournament_id, playerTable.tournament_id), gte(divisionTable.date, today)),
      ),
    ),
  );
  const overPlayers = db
    .select({ id: playerTable.id })
    .from(playerTable)
    .where(
      and(
        over,
        // Desktop apps up to v0.1.0 leave no owner, so nobody knows their last sync: those wait for the 30 days.
        exists(
          db
            .select()
            .from(tournamentOwnerTable)
            .where(
              and(
                eq(tournamentOwnerTable.tournament_id, playerTable.tournament_id),
                lt(tournamentOwnerTable.last_sync, quiet),
              ),
            ),
        ),
      ),
    );
  await db
    .delete(pushSubscriptionTable)
    .where(
      or(
        lt(pushSubscriptionTable.created_at, new Date(now - 30 * 24 * HOUR)),
        and(lt(pushSubscriptionTable.created_at, quiet), inArray(pushSubscriptionTable.player_id, overPlayers)),
      ),
    );
}
