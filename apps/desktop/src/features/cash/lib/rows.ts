import type { Division, Player } from "@/types/db";

export const euro = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });

export type Fee = { name: string; amount: number };
export type CashRow = { player: Player; fees: Fee[]; due: number; open: number };

export const fee = (d: Division, player: Player) =>
  (d.start_money ?? 0) + (player.late ? (d.late_registration_fee ?? 0) : 0);
