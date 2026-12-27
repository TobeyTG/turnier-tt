import { largest, parseZoom, smallest, zoomed } from "@/features/hall/lib/tableZoom";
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
