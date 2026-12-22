import { useSuspenseQueries, useSuspenseQuery } from "@tanstack/react-query";
import type { Participant_Serialize as Participant } from "@/bindings";
import { divisionsQuery, participantsQuery, playersQuery } from "@/queries";
import type { Division, Player } from "@/types/db";

export const euro = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });

export type Fee = { name: string; amount: number };
export type CashRow = { player: Player; fees: Fee[]; due: number; open: number };

const fee = (d: Division, player: Player) => (d.start_money ?? 0) + (player.late ? (d.late_registration_fee ?? 0) : 0);

/** Every player in a class with what they owe: start money, plus late fees for a late entry. */
export function useCashRows(): CashRow[] {
  const { data: players } = useSuspenseQuery(playersQuery);
  // An Endrunde or Trostrunde is paid with its Vorrunde.
  const { data: divisions } = useSuspenseQuery({
    ...divisionsQuery,
    select: (all: Division[]) => all.filter((d) => d.carry_over_from == null),
  });
  const registered = useSuspenseQueries({
    queries: divisions.map((d) => ({
      ...participantsQuery(d.id),
      select: (participants: Participant[]) =>
        new Set(participants.flatMap((p) => (p.partner ? [p.player.id, p.partner.id] : [p.player.id]))),
    })),
  }).map((query) => query.data);

  return players.flatMap((player) => {
    const classes = divisions.filter((_, index) => registered[index].has(player.id));
    // Someone who paid and then left every class still counts for the cash in the box.
    if (classes.length === 0 && !player.paid) return [];
    const fees = classes.map((d) => ({ name: d.name, amount: fee(d, player) }));
    const due = fees.reduce((sum, f) => sum + f.amount, 0);
    return [{ player, fees, due, open: player.paid ? Math.max(0, due - (player.paid_amount ?? due)) : due }];
  });
}
