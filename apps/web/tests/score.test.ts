import { describe, expect, it } from "bun:test";
import { checkSets, winSets } from "@/utils/score";

describe("checkSets", () => {
  it("accepts a complete match and names the winner", () => {
    expect(
      checkSets([
        [11, 7],
        [9, 11],
        [12, 10],
        [11, 4],
      ]),
    ).toEqual({ winner: 1 });
    expect(
      checkSets(
        [
          [3, 11],
          [5, 11],
        ],
        2,
      ),
    ).toEqual({ winner: 2 });
  });

  it("rejects impossible sets, missing sets and sets after the end", () => {
    expect(
      checkSets([
        [11, 10],
        [11, 0],
        [11, 0],
      ]),
    ).toHaveProperty("error");
    expect(
      checkSets([
        [13, 10],
        [11, 0],
        [11, 0],
      ]),
    ).toHaveProperty("error");
    expect(
      checkSets([
        [10, 8],
        [11, 0],
        [11, 0],
      ]),
    ).toHaveProperty("error");
    expect(
      checkSets([
        [11, 5],
        [11, 5],
      ]),
    ).toHaveProperty("error");
    expect(
      checkSets([
        [11, 5],
        [11, 5],
        [11, 5],
        [11, 5],
      ]),
    ).toHaveProperty("error");
  });
});

describe("winSets", () => {
  it("reads the setting like the desktop app", () => {
    expect(winSets(34, false)).toBe(3);
    expect(winSets(34, true)).toBe(4);
    expect(winSets(2, true)).toBe(2);
    expect(winSets(null, false)).toBe(3);
  });
});
