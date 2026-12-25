import { describe, expect, it } from "vitest";
import { lastPlayedOf, planFill, restMinutes } from "@/features/hall/lib/fillTables";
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

  it("sends a match from the Zeitplan to its planned table when that one is free", () => {
    const planned = { ...match(1, 1, 2), match: { id: 1, planned_table: 5 } } as unknown as MatchDetails;
    expect(planFill([planned, match(2, 3, 4)], [2, 5], new Set())).toEqual([
      { matchId: 1, table: 5 },
      { matchId: 2, table: 2 },
    ]);
  });

  it("counts doubles partners as busy", () => {
    expect(planFill([match(1, 1, 2, 3), match(2, 3, 4)], [1, 2], new Set())).toEqual([{ matchId: 1, table: 1 }]);
  });
});

const played = (id: number, at: number, ...players: number[]) =>
  ({ ...match(id, ...players), match: { id, finished_at: at } }) as unknown as MatchDetails;

describe("restMinutes", () => {
  it("counts from the latest match of either player, up to the limit", () => {
    const last = lastPlayedOf([played(1, 1000, 1, 2), played(2, 1300, 3, 1), played(3, 400, 4, 5)]);
    expect(restMinutes(match(9, 1, 4), last, 1300 + 3 * 60 + 10)).toBe(3);
    expect(restMinutes(match(9, 4, 5), last, 1300 + 3 * 60)).toBeUndefined();
    expect(restMinutes(match(9, 6, 7), last, 2000)).toBeUndefined();
  });
});
