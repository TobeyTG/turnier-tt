import { describe, expect, it } from "vitest";
import { aimAt, type Arrow, nextTarget } from "@/utils/nextTarget";

const target = (id: string, left: number, top: number, width = 90, height = 30) => ({
  id,
  box: { left, top, width, height },
});

describe("dragging with the arrow keys", () => {
  // Two rows of three cells, and a tall list to the right.
  const targets = [
    ...[0, 1].flatMap((row) => [0, 1, 2].map((column) => target(`${column}-${row}`, column * 100, row * 40))),
    target("list", 400, 0, 150, 600),
  ];
  const from = (x: number, y: number) => (arrow: Arrow) => nextTarget({ x, y }, arrow, targets)?.id;

  it("goes to the neighbour on that side", () => {
    const go = from(145, 15);
    expect(go("ArrowLeft")).toBe("0-0");
    expect(go("ArrowRight")).toBe("2-0");
    expect(go("ArrowDown")).toBe("1-1");
    expect(go("ArrowUp")).toBeUndefined();
  });

  it("goes back from the list to the row next to it", () => {
    expect(from(245, 55)("ArrowRight")).toBe("list");
    expect(from(475, 55)("ArrowLeft")).toBe("2-1");
    expect(from(475, 55)("ArrowDown")).toBeUndefined();
  });

  it("stays at its height on a tall target and in the middle of a small one", () => {
    expect(aimAt({ x: 245, y: 55 }, targets.at(-1)!.box)).toEqual({ x: 475, y: 55 });
    expect(aimAt({ x: 0, y: 0 }, targets[1].box)).toEqual({ x: 145, y: 15 });
  });
});
