"use server";
import { and, eq, ne, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { headers } from "next/headers";
import { WebPushError } from "web-push";
import { clientIp, tooMany } from "@/backend/access";
import { isGone, playerUrl, pushKey, send } from "@/backend/push";
import { playerTable, pushSubscriptionTable } from "@/db/schema";
import { pushSubscriptionSchema } from "@/types/client";

const db = drizzle(process.env.DATABASE_URL!);

/** Room for the family and the coach. Without a limit, one call could send any number of messages. */
const MAX_DEVICES = 20;
/** Plenty for a coach, and one browser cannot take a place at every player of a tournament. */
const MAX_PLAYERS = 20;

const row = (endpoint: string, playerId: string) =>
  and(eq(pushSubscriptionTable.endpoint, endpoint), eq(pushSubscriptionTable.player_id, playerId));

/** Why this device may not follow the player, if so. Signing up again is always fine. */
async function refusal(tx: Pick<typeof db, "$count">, endpoint: string, playerId: string) {
  const { endpoint: device, player_id: player } = pushSubscriptionTable;
  if ((await tx.$count(pushSubscriptionTable, and(eq(player, playerId), ne(device, endpoint)))) >= MAX_DEVICES)
    return "Für diesen Spieler sind schon zu viele Geräte angemeldet.";
  if ((await tx.$count(pushSubscriptionTable, and(eq(device, endpoint), ne(player, playerId)))) >= MAX_PLAYERS)
    return "Dieses Gerät ist schon für zu viele Spieler angemeldet.";
  return undefined;
}

/** Anyone may follow any player: calls are public anyway, and parents and coaches want them too. */
export async function subscribe(playerId: string, subscription: unknown): Promise<{ error?: string; gone?: boolean }> {
  if (tooMany(clientIp(await headers()))) return { error: "Zu viele Anfragen. Versuch es gleich noch einmal." };
  const parsed = pushSubscriptionSchema.safeParse(subscription);
  if (!parsed.success || !pushKey) return { error: "Dieser Browser wird leider nicht unterstützt." };
  const [player] = await db.select().from(playerTable).where(eq(playerTable.id, playerId));
  if (!player) return { error: "Diesen Spieler gibt es nicht mehr." };
  const device = { endpoint: parsed.data.endpoint, ...parsed.data.keys };
  const refused = await refusal(db, device.endpoint, playerId);
  if (refused) return { error: refused };
  try {
    // Shows the player that it works, and keeps made-up addresses from taking up the player's places.
    await send(player.tournament_id, device, {
      title: "Benachrichtigung ist an",
      body: `Du hörst von uns, sobald ${player.first_name} ${player.last_name} an einen Tisch gerufen wird.`,
      tag: `welcome-${playerId}`,
      url: playerUrl(player),
    });
  } catch (error) {
    console.warn("Push test not sent:", error instanceof WebPushError ? error.statusCode : error);
    return {
      error: "Der Push-Dienst deines Browsers hat die Anmeldung abgelehnt. Versuch es später noch einmal.",
      gone: isGone(error),
    };
  }
  return db.transaction(async (tx) => {
    // Sign-ups at the same moment must not all take the last place.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${playerId}))`);
    const refused = await refusal(tx, device.endpoint, playerId);
    if (refused) return { error: refused };
    await tx
      .insert(pushSubscriptionTable)
      .values({ ...device, player_id: playerId })
      .onConflictDoUpdate({
        target: [pushSubscriptionTable.endpoint, pushSubscriptionTable.player_id],
        set: { ...parsed.data.keys, created_at: new Date() },
      });
    return {};
  });
}

export async function unsubscribe(endpoint: string, playerId: string) {
  await db.delete(pushSubscriptionTable).where(row(endpoint, playerId));
}

export async function isSubscribed(endpoint: string, playerId: string) {
  return (await db.$count(pushSubscriptionTable, row(endpoint, playerId))) > 0;
}
