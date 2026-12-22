import type { Slot } from "@/bindings";
import { playerName } from "@/utils/format";

export function slotLabel(slot: Slot) {
  return slot.kind === "double" ? `D${slot.home} – D${slot.away}` : `A${slot.home} – B${slot.away}`;
}

export function gamePlayers(players: { first_name: string; last_name: string }[]) {
  return players.length ? players.map((p) => playerName(p)).join(" / ") : "–";
}
