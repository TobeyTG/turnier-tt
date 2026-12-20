import { describe, expect, it } from "vitest";
import { planFill } from "@/features/hall/fillTables";
import type { MatchDetails } from "@/types/db";

const match = (id: number, ...players: number[]) =>
  ({
    match: { id },
    player1: { id: players[0] },
    player2: { id: players[1] },
    partner1: players[2] ? { id: players[2] } : null,
    partner2: null,
  }) as unknown as MatchDetails;

describe("planFill", () => {
  it("skips matches whose players are busy or were just called", () => {
    const queue = [match(1, 1, 2), match(2, 3, 9), match(3, 1, 4), match(4, 5, 6), match(5, 7, 8)];
    expect(planFill(queue, [2, 5], new Set([9]))).toEqual([
      { matchId: 1, table: 2 },
      { matchId: 4, table: 5 },
    ]);
  });

  it("counts doubles partners as busy", () => {
    expect(planFill([match(1, 1, 2, 3), match(2, 3, 4)], [1, 2], new Set())).toEqual([{ matchId: 1, table: 1 }]);
  });
});
