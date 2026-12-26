import { describe, expect, it } from "vitest";
import { defaultLayout, GRID, layoutOf, moveTable, tracks } from "@/features/hall/lib/layout";

const table = (number: number, grid_column: number | null, grid_row: number | null) => ({
  number,
  locked: false,
  grid_column,
  grid_row,
});
const distinct = (cells: { column: number; row: number }[]) => new Set(cells.map((c) => `${c.column}-${c.row}`)).size;

describe("hall layout", () => {
  it("is off until a table was placed; a lock alone does not place it", () => {
    expect(layoutOf(4, [])).toBeUndefined();
    expect(layoutOf(4, [table(2, null, null)])).toBeUndefined();
    // Only a table the hall no longer has.
    expect(layoutOf(4, [table(9, 0, 0)])).toBeUndefined();
  });

  it("puts tables added later below the others", () => {
    const layout = layoutOf(3, [table(1, 0, 0), table(2, 3, 1)])!;
    expect(layout.positions).toContainEqual({ number: 3, column: 0, row: 2 });
    expect([layout.columns, layout.rows]).toEqual([4, 3]);
  });

  it("finds a cell inside the hall for every table", () => {
    const full = layoutOf(30, [table(1, 0, GRID - 1)])!;
    expect(full.positions).toHaveLength(30);
    for (const layout of [defaultLayout(200), full]) {
      expect(distinct(layout.positions)).toBe(layout.positions.length);
      expect(Math.max(layout.columns, layout.rows)).toBeLessThanOrEqual(GRID);
    }
  });

  it("swaps two tables, or moves one to a free cell", () => {
    const start = [
      { number: 1, column: 0, row: 0 },
      { number: 2, column: 1, row: 0 },
    ];
    expect(moveTable(start, 1, 1, 0)).toEqual([
      { number: 1, column: 1, row: 0 },
      { number: 2, column: 0, row: 0 },
    ]);
    expect(moveTable(start, 1, 4, 2)).toEqual([{ number: 1, column: 4, row: 2 }, start[1]]);
  });

  it("makes empty columns an aisle", () => {
    expect(tracks(3, [0, 2, 2], "1fr", "1rem")).toBe("1fr 1rem 1fr");
  });
});
