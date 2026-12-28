import {
  fittedWidth,
  gaps,
  largest,
  parseZoom,
  smallest,
  spread,
  tableRatio,
  zoomed,
} from "@/features/hall/lib/tableZoom";
import { expect, it } from "vitest";

it("steps from any width and stops at the ends", () => {
  expect(zoomed(10, 1)).toBe(11.5);
  expect(zoomed(10, -1)).toBe(9.5);
  expect(zoomed(9.4, 1)).toBe(11.5);
  expect(zoomed(largest, 1)).toBe(largest);
  expect(zoomed(smallest, -1)).toBe(smallest);
  // Fitted tables can be beyond the steps; no button may turn them the wrong way.
  expect(zoomed(3, -1)).toBe(3);
  expect(zoomed(50, 1)).toBe(50);
});

it("fits the tables when nothing usable is stored", () => {
  expect(parseZoom("14")).toBe(14);
  for (const stored of [null, "", "0", "999", "groß"]) expect(parseZoom(stored)).toBeNull();
});

const lines = 4;
const heightOf = (width: number) => lines + width * tableRatio;

it.each([
  [10, 60, 40],
  [10, 40, 60],
  [16, 90, 45],
  [1, 30, 30],
])("fits %i tables into a room of %i × %i rem", (count, width, height) => {
  const table = fittedWidth({ width, height, lines }, count, undefined);
  const shown = (size: number) => {
    const columns = Math.floor((width + gaps.list) / (size + gaps.list));
    const rows = Math.ceil(count / columns);
    return columns > 0 && rows * heightOf(size) + (rows - 1) * gaps.list <= height;
  };
  expect(shown(table)).toBe(true);
  expect(shown(table + 0.1)).toBe(false);
});

it("fits an arranged hall with its aisles", () => {
  const layout = {
    columns: 4,
    rows: 2,
    positions: [
      { number: 1, column: 0, row: 0 },
      { number: 2, column: 1, row: 0 },
      { number: 3, column: 3, row: 1 },
    ],
  };
  const wide = fittedWidth({ width: 40, height: 90, lines }, 3, layout);
  const high = fittedWidth({ width: 90, height: 25, lines }, 3, layout);
  expect(3 * wide + gaps.aisle + 3 * gaps.column).toBeCloseTo(40, 0);
  expect(2 * heightOf(high) + gaps.row).toBeCloseTo(25, 0);
});

it("keeps tables legible, and no larger than by hand", () => {
  expect(fittedWidth({ width: 40, height: 10, lines }, 40, undefined)).toBe(6);
  expect(fittedWidth({ width: 200, height: 200, lines }, 1, undefined)).toBe(largest);
});

it("makes tables a little wider where only the height is short", () => {
  const room = { width: 60, height: 40, lines };
  const layout = {
    columns: 3,
    rows: 1,
    positions: [0, 1, 2].map((column) => ({ number: column + 1, column, row: 0 })),
  };
  expect(spread(12, room, 3, layout)).toEqual({ columns: 3, width: 15 });
  expect(spread(18, room, 3, layout).width).toBe(19.5);
  // Never narrower than asked for.
  expect(spread(30, room, 3, layout).width).toBe(30);
  // Four would fit into a row, but nine tables need three rows either way.
  expect(spread(13, room, 9, undefined)).toEqual({ columns: 3, width: 16.25 });
  expect(spread(80, room, 9, undefined)).toEqual({ columns: 1, width: 80 });
});
