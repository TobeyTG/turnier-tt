import { calculateEndScore } from "@/utils/matchUtils";
import { describe, expect, it } from "vitest";

const set = (player1_score: number, player2_score: number) => ({
  id: 0,
  match_id: 0,
  set_number: 0,
  player1_score,
  player2_score,
});

describe("calculateEndScore", () => {
  it("counts won sets per player", () => {
    expect(calculateEndScore([set(11, 4), set(5, 11), set(12, 10), set(11, 9)])).toEqual([3, 1]);
  });

  it("is 0:0 without sets", () => {
    expect(calculateEndScore([])).toEqual([0, 0]);
  });
});
