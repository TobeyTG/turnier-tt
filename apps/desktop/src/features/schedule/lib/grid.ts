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

/** Running and finished matches keep their place in the plan. */
export const isFixed = (m: MatchDetails) => m.match.done || !!m.match.table_name;

/**
 * Drops a match on a cell. A match already there changes places with it, or goes back to the
 * unplanned ones when the dropped match had no place. Nothing moves onto a fixed match.
 */
export function moveTo(
  match: MatchDetails,
  at: string,
  table: number,
  planned: MatchDetails[],
): PlanSlot_Deserialize[] {
  const { id, planned_at, planned_table } = match.match;
  const there = planned.find((m) => m.match.planned_at === at && m.match.planned_table === table);
  if (there && (there.match.id === id || isFixed(there))) return [];
  const slots: PlanSlot_Deserialize[] = [{ match_id: id, at, table }];
  if (there) slots.push({ match_id: there.match.id, at: planned_at, table: planned_table });
  return slots;
}

/** Matches of a row whose player (or partner) is planned twice in it. */
export function doubleBooked(row: MatchDetails[]) {
  const seen = new Map<number, number>();
  for (const m of row) for (const id of playersOf(m)) seen.set(id, (seen.get(id) ?? 0) + 1);
  return new Set(row.filter((m) => playersOf(m).some((id) => seen.get(id)! > 1)).map((m) => m.match.id));
}

/**
 * MKTT's "Runde vervollständigen": the empty tables from `fromTable` on get the next unplanned
 * matches, skipping those whose players are already in the row. Locked tables stay empty.
 */
export function completeRow(
  at: string,
  row: MatchDetails[],
  fromTable: number,
  tableCount: number,
  unplanned: MatchDetails[],
  locked: ReadonlySet<number>,
): PlanSlot_Deserialize[] {
  const taken = new Set(row.map((m) => m.match.planned_table));
  const busy = new Set(row.flatMap(playersOf));
  const left = [...unplanned];
  const slots: PlanSlot_Deserialize[] = [];
  for (let table = fromTable; table <= tableCount; table++) {
    if (taken.has(table) || locked.has(table)) continue;
    const index = left.findIndex((m) => !playersOf(m).some((id) => busy.has(id)));
    if (index < 0) break;
    const [match] = left.splice(index, 1);
    playersOf(match).forEach((id) => busy.add(id));
    slots.push({ match_id: match.match.id, at, table });
  }
  return slots;
}

/**
 * Takes the forecast as the plan for every match not planned yet. The forecast fills tables that
 * are free by now, but the cell of a running or finished match stays its own: next to it then.
 */
export function proposal(unplanned: MatchDetails[], plan: Forecast, planned: MatchDetails[]): PlanSlot_Deserialize[] {
  const taken = new Set(planned.filter(isFixed).map((m) => `${m.match.planned_at}|${m.match.planned_table}`));
  return unplanned.flatMap((m) => {
    const next = plan.matches.get(m.match.id);
    if (!next || m.match.table_name) return [];
    let start = roundUp(next.start);
    while (taken.has(`${slotOf(start)}|${next.table}`)) start += 300_000;
    taken.add(`${slotOf(start)}|${next.table}`);
    return [{ match_id: m.match.id, at: slotOf(start), table: next.table }];
  });
}

/** The tables with matches, in blocks that fit side by side on a landscape A4 page. */
export function paperBlocks(planned: MatchDetails[]) {
  const tables = [...new Set(planned.flatMap((m) => m.match.planned_table ?? []))].toSorted((a, b) => a - b);
  const count = Math.ceil(tables.length / 6);
  const size = Math.ceil(tables.length / count);
  return Array.from({ length: count }, (_, index) => tables.slice(index * size, (index + 1) * size));
}
