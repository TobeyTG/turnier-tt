/** Widths of a table in rem. */
const widths = [4, 5, 6.5, 8, 9.5, 11.5, 14, 17, 21, 26, 32, 40];
export const smallest = widths[0];
export const largest = widths[widths.length - 1];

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
