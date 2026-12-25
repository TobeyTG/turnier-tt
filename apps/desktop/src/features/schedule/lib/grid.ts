import type { PlanSlot_Deserialize } from "@/bindings";
import { playersOf } from "@/features/hall/lib/fillTables";
import type { MatchDetails } from "@/types/db";
import type { Forecast } from "./forecast";

const pad = (n: number) => String(n).padStart(2, "0");

/** A point in time as the Zeitplan stores it: local `YYYY-MM-DDTHH:MM`. */
export function slotOf(time: number) {
  const d = new Date(time);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const timeOf = (slot: string) => new Date(slot).getTime();

/** Up to the next full five minutes, so the proposal lands on rows that read well. */
export const roundUp = (time: number) => Math.ceil(time / 300_000) * 300_000;

/** Matches of a row whose player (or partner) is planned twice in it. */
export function doubleBooked(row: MatchDetails[]) {
  const seen = new Map<number, number>();
  for (const m of row) for (const id of playersOf(m)) seen.set(id, (seen.get(id) ?? 0) + 1);
  return new Set(row.filter((m) => playersOf(m).some((id) => seen.get(id)! > 1)).map((m) => m.match.id));
}

/**
 * MKTT's "Runde vervollständigen": the empty tables from `fromTable` on get the next unplanned
 * matches, skipping those whose players are already in the row.
 */
export function completeRow(
  at: string,
  row: MatchDetails[],
  fromTable: number,
  tableCount: number,
  unplanned: MatchDetails[],
): PlanSlot_Deserialize[] {
  const taken = new Set(row.map((m) => m.match.planned_table));
  const busy = new Set(row.flatMap(playersOf));
  const left = [...unplanned];
  const slots: PlanSlot_Deserialize[] = [];
  for (let table = fromTable; table <= tableCount; table++) {
    if (taken.has(table)) continue;
    const index = left.findIndex((m) => !playersOf(m).some((id) => busy.has(id)));
    if (index < 0) break;
    const [match] = left.splice(index, 1);
    playersOf(match).forEach((id) => busy.add(id));
    slots.push({ match_id: match.match.id, at, table });
  }
  return slots;
}

/** Takes the forecast as the plan for every match not planned yet. */
export function proposal(unplanned: MatchDetails[], plan: Forecast): PlanSlot_Deserialize[] {
  return unplanned.flatMap((m) => {
    const planned = plan.matches.get(m.match.id);
    return planned && !m.match.table_name
      ? [{ match_id: m.match.id, at: slotOf(roundUp(planned.start)), table: planned.table }]
      : [];
  });
}
