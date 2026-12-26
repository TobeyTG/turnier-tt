import type { KoSlot } from "@/bindings";

/** Dropping a player here takes them out of the bracket again. */
export const poolId = "ko-pool";

export const slotId = (matchId: number, side: KoSlot["side"]) => `ko-slot|${matchId}|${side}`;

/** `undefined`: not a place for a player. `null`: back to the list. */
export function droppedSlot(id: string | number | undefined): KoSlot | null | undefined {
  if (id === poolId) return null;
  const [kind, matchId, side] = String(id ?? "").split("|");
  if (kind !== "ko-slot" || (side !== "player1" && side !== "player2")) return undefined;
  return { match_id: Number(matchId), side };
}
