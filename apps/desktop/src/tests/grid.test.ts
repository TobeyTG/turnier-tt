import { describe, expect, it } from "vitest";
import { completeRow, doubleBooked, moveTo, paperBlocks, proposal, timeOf } from "@/features/schedule/lib/grid";
import type { MatchDetails } from "@/types/db";

const m = (id: number, p1: number, p2: number, table: number | null = null) =>
  ({
    match: { id, planned_table: table },
    player1: { id: p1 },
    player2: { id: p2 },
    partner1: null,
    partner2: null,
  }) as unknown as MatchDetails;

const placed = (id: number, slot: string | null, table: number | null, state = {}) =>
  ({
    match: { id, planned_at: slot, planned_table: table, done: false, table_name: null, ...state },
  }) as MatchDetails;

const on = (...tables: number[]) => tables.map((table) => placed(table, "2026-12-21T10:00", table));

describe("Zeitplan grid", () => {
  it("completes a row to the right, skipping players already in it", () => {
    const row = [m(1, 1, 2, 1)];
    const unplanned = [m(2, 1, 3), m(3, 4, 5), m(4, 3, 4), m(5, 6, 7)];
    expect(completeRow("2026-12-21T10:00", row, 2, 4, unplanned, new Set())).toEqual([
      { match_id: 3, at: "2026-12-21T10:00", table: 2 },
      { match_id: 5, at: "2026-12-21T10:00", table: 3 },
    ]);
    expect(completeRow("2026-12-21T10:00", row, 1, 4, unplanned, new Set([2, 4]))).toEqual([
      { match_id: 3, at: "2026-12-21T10:00", table: 3 },
    ]);
  });

  it("marks matches whose player is planned twice in a row", () => {
    expect([...doubleBooked([m(1, 1, 2), m(2, 2, 3), m(3, 4, 5)])]).toEqual([1, 2]);
  });

  it("proposes no cell of a running or finished match", () => {
    const at = "2026-12-21T10:20";
    const plan = {
      matches: new Map([[1, { start: timeOf(at), end: 0, table: 1 }]]),
      ends: new Map(),
      estimatedKo: new Set<number>(),
    };
    expect(proposal([placed(1, null, null)], plan, [placed(2, at, 1)])).toEqual([{ match_id: 1, at, table: 1 }]);
    expect(proposal([placed(1, null, null)], plan, [placed(2, at, 1, { done: true })])).toEqual([
      { match_id: 1, at: "2026-12-21T10:25", table: 1 },
    ]);
    // Two matches moved out of the way do not end up in the same cell.
    plan.matches.set(2, { start: timeOf("2026-12-21T10:25"), end: 0, table: 1 });
    const done = placed(3, at, 1, { done: true });
    expect(proposal([placed(1, null, null), placed(2, null, null)], plan, [done]).map((s) => s.at)).toEqual([
      "2026-12-21T10:25",
      "2026-12-21T10:30",
    ]);
  });

  describe("dropping a match on a cell", () => {
    const at = "2026-12-21T10:00";
    const later = "2026-12-21T10:20";

    it("moves it to an empty cell", () => {
      expect(moveTo(placed(1, null, null), at, 2, [])).toEqual([{ match_id: 1, at, table: 2 }]);
    });

    it("swaps two planned matches", () => {
      const [a, b] = [placed(1, at, 1), placed(2, later, 3)];
      expect(moveTo(a, later, 3, [a, b])).toEqual([
        { match_id: 1, at: later, table: 3 },
        { match_id: 2, at, table: 1 },
      ]);
    });

    it("sends the match there back to the unplanned ones when the dropped one had no place", () => {
      expect(moveTo(placed(1, null, null), at, 1, [placed(2, at, 1)])).toEqual([
        { match_id: 1, at, table: 1 },
        { match_id: 2, at: null, table: null },
      ]);
    });

    it("changes nothing on its own cell, a running or a finished match", () => {
      const a = placed(1, at, 1);
      expect(moveTo(a, at, 1, [a])).toEqual([]);
      expect(moveTo(a, at, 2, [a, placed(2, at, 2, { table_name: "2" })])).toEqual([]);
      expect(moveTo(a, at, 2, [a, placed(2, at, 2, { done: true })])).toEqual([]);
    });
  });

  it("splits the used tables evenly into blocks for paper", () => {
    expect(paperBlocks([])).toEqual([]);
    expect(paperBlocks(on(3, 1, 3))).toEqual([[1, 3]]);
    expect(paperBlocks(on(1, 2, 3, 4, 5, 6, 7, 8, 9, 10))).toEqual([
      [1, 2, 3, 4, 5],
      [6, 7, 8, 9, 10],
    ]);
  });
});
