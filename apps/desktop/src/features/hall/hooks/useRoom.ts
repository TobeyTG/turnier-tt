import { type RefObject, useLayoutEffect, useState } from "react";
import { type Room, smallest } from "../lib/tableZoom";

/** Below the tables, the padding of the page. */
const bottom = 1.5;

/** Measuring a card gives fractions that differ from one size to the next. */
const same = (a: number, b: number) => Math.abs(a - b) < 0.02;

/** Measures what the window has left for the tables in `grid`. */
export function useRoom(grid: RefObject<HTMLDivElement | null>): Room {
  const [room, setRoom] = useState<Room>({ width: smallest, height: 0, lines: 0 });
  useLayoutEffect(() => {
    const measure = () => {
      const card = grid.current?.firstElementChild?.getBoundingClientRect();
      if (!grid.current || !card) return;
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      // Not clientWidth: rounded up, as with 125 % scaling, the last table of a row would not fit.
      const box = grid.current.getBoundingClientRect();
      const top = box.top + window.scrollY;
      const table = parseFloat(getComputedStyle(grid.current).getPropertyValue("--table-height"));
      const next = {
        width: box.width / rem,
        height: (window.innerHeight - top) / rem - bottom,
        lines: card.height / rem - table,
      };
      setRoom((r) => (r.width === next.width && same(r.height, next.height) && same(r.lines, next.lines) ? r : next));
    };
    measure();
    // Its box changes with the sidebar and with the lines above it, but not with a window it already overflows.
    const observer = new ResizeObserver(measure);
    if (grid.current?.parentElement) observer.observe(grid.current.parentElement);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [grid]);
  return room;
}
