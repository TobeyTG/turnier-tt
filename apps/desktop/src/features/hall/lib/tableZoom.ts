import type { Layout } from "./layout";

/** Widths of a table in rem. */
const widths = [4, 5, 6.5, 8, 9.5, 11.5, 14, 17, 21, 26, 32, 40];
export const smallest = widths[0];
export const largest = widths[widths.length - 1];
/** Fitted tables do not get smaller than this: a few letters of a name and the time still have room. */
const legible = 6;

/** Height of a table for its width. */
export const tableRatio = 152.5 / 274;
/** Where only the height is short, more of the names fits on tables this much wider than real ones; more looks odd. */
const stretch = 1.25;
/** Between the tables, in rem. An aisle is a column or row without a table. */
export const gaps = { list: 1.5, column: 0.75, row: 1.5, aisle: 1 };

/** The next width above or below; `current` is any width, as fitted tables have. */
export function zoomed(current: number, direction: 1 | -1) {
  // Fitted tables are rarely exactly as wide as a step; one that hardly differs would look like a dead button.
  const visible = 0.3;
  return direction > 0
    ? (widths.find((width) => width > current + visible) ?? Math.max(current, largest))
    : (widths.findLast((width) => width < current - visible) ?? Math.min(current, smallest));
}

/** Null, the default, fits the tables into the window. */
export function parseZoom(stored: string | null) {
  const width = Number(stored);
  return stored !== null && width >= smallest && width <= largest ? width : null;
}

/** In rem. */
export interface Room {
  width: number;
  height: number;
  /** Height of the lines above and below each table. */
  lines: number;
}

/** The largest width with which all tables are in sight, in rem. */
export function fittedWidth(room: Room, count: number, layout: Layout | undefined) {
  const fit = (columns: number, rows: number, acrossGaps: number, downGaps: number) =>
    Math.min((room.width - acrossGaps) / columns, ((room.height - downGaps) / rows - room.lines) / tableRatio);
  let width: number;
  if (layout) {
    const { columns, rows, across, down } = spaces(layout);
    width = fit(columns, rows, across, down);
  } else {
    const perRow = Array.from({ length: count }, (_, index) => index + 1);
    width = Math.max(
      ...perRow.map((columns) => {
        const rows = Math.ceil(count / columns);
        return fit(columns, rows, (columns - 1) * gaps.list, (rows - 1) * gaps.list);
      }),
    );
  }
  // Rounded down, or the last table of a row could miss its place by a hair.
  return Math.min(largest, Math.max(legible, roundDown(width)));
}

/** How many tables stand side by side, and how wide they are with the height of `width`. */
export function spread(width: number, room: Room, count: number, layout: Layout | undefined) {
  let columns: number;
  let across: number;
  if (layout) ({ columns, across } = spaces(layout));
  else {
    const most = Math.min(count, Math.max(1, Math.floor((room.width + gaps.list) / (width + gaps.list))));
    // As few as fill the same number of rows, so that they get wider instead of leaving a gap at the end.
    columns = Math.ceil(count / Math.ceil(count / most));
    across = (columns - 1) * gaps.list;
  }
  const filling = roundDown((room.width - across) / columns);
  return { columns, width: Math.max(width, Math.min(filling, width * stretch, largest)) };
}

const roundDown = (width: number) => Math.floor(width * 16) / 16;

/** Columns and rows with tables, and the space between them. */
function spaces(layout: Layout) {
  const columns = new Set(layout.positions.map((p) => p.column)).size;
  const rows = new Set(layout.positions.map((p) => p.row)).size;
  return {
    columns,
    rows,
    across: (layout.columns - 1) * gaps.column + (layout.columns - columns) * gaps.aisle,
    down: (layout.rows - 1) * gaps.row + (layout.rows - rows) * gaps.aisle,
  };
}
