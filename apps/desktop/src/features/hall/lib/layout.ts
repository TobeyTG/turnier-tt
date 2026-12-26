import type { TablePosition } from "@/bindings";
import type { HallTable } from "@/types/db";

/** The backend takes no table beyond this, in both directions. */
export const GRID = 20;
/** How the tables stand before anyone arranges them. */
const PER_ROW = 5;

export type Layout = { positions: TablePosition[]; columns: number; rows: number };

const cellOf = ({ column, row }: Pick<TablePosition, "column" | "row">) => `${column}-${row}`;

/**
 * Where the tables 1 to `count` stand in the hall; undefined as long as nobody arranged them.
 * Tables added later stand in rows of their own below the others.
 */
export function layoutOf(count: number, stored: HallTable[]): Layout | undefined {
  const placed = stored.flatMap(({ number, grid_column: column, grid_row: row }) =>
    number <= count && column !== null && row !== null ? [{ number, column, row }] : [],
  );
  return placed.length > 0 ? complete(count, placed) : undefined;
}

/** The layout to start arranging from. */
export const defaultLayout = (count: number): Layout => complete(count, []);

function complete(count: number, placed: TablePosition[]): Layout {
  const known = new Set(placed.map((p) => p.number));
  const missing = Array.from({ length: count }, (_, index) => index + 1).filter((number) => !known.has(number));
  const below = Math.max(-1, ...placed.map((p) => p.row)) + 1;
  // More rows than the hall has would be refused, so many tables stand closer together.
  const perRow = Math.max(PER_ROW, Math.ceil(missing.length / Math.max(1, GRID - below)));
  const taken = new Set(placed.map(cellOf));
  const added = missing.map((number, index) => ({
    number,
    column: index % perRow,
    row: below + Math.floor(index / perRow),
  }));
  // At the lower wall there is no row left: take the gaps.
  const gaps = Array.from({ length: GRID * GRID }, (_, index) => ({
    column: index % GRID,
    row: Math.floor(index / GRID),
  })).filter((cell) => !taken.has(cellOf(cell)));
  const fits = added.every((p) => p.row < GRID && p.column < GRID);
  const positions = [...placed, ...(fits ? added : missing.map((number, index) => ({ number, ...gaps[index] })))];
  return {
    positions,
    columns: Math.max(...positions.map((p) => p.column)) + 1,
    rows: Math.max(...positions.map((p) => p.row)) + 1,
  };
}

/** Puts a table on a cell; a table already there swaps places with it. */
export function moveTable(positions: TablePosition[], number: number, column: number, row: number): TablePosition[] {
  const from = positions.find((p) => p.number === number);
  if (!from) return positions;
  return positions.map((p) =>
    p.number === number
      ? { number, column, row }
      : p.column === column && p.row === row
        ? { number: p.number, column: from.column, row: from.row }
        : p,
  );
}

/** Grid tracks: columns or rows without a table are only a gap, like an aisle in the hall. */
export function tracks(count: number, used: number[], full: string, gap: string) {
  const filled = new Set(used);
  return Array.from({ length: count }, (_, index) => (filled.has(index) ? full : gap)).join(" ");
}
