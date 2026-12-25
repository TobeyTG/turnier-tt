import { describe, expect, it } from "vitest";
import { completeRow, doubleBooked } from "@/features/schedule/lib/grid";
import type { MatchDetails } from "@/types/db";

const m = (id: number, p1: number, p2: number, table: number | null = null) =>
  ({
    match: { id, planned_table: table },
    player1: { id: p1 },
    player2: { id: p2 },
    partner1: null,
    partner2: null,
  }) as unknown as MatchDetails;

describe("Zeitplan grid", () => {
  it("completes a row to the right, skipping players already in it", () => {
    const row = [m(1, 1, 2, 1)];
    const unplanned = [m(2, 1, 3), m(3, 4, 5), m(4, 3, 4), m(5, 6, 7)];
    expect(completeRow("2026-12-21T10:00", row, 2, 4, unplanned)).toEqual([
      { match_id: 3, at: "2026-12-21T10:00", table: 2 },
      { match_id: 5, at: "2026-12-21T10:00", table: 3 },
    ]);
  });

  it("marks matches whose player is planned twice in a row", () => {
    expect([...doubleBooked([m(1, 1, 2), m(2, 2, 3), m(3, 4, 5)])]).toEqual([1, 2]);
  });
});
