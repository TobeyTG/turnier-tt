import { describe, expect, it } from "vitest";
import { seenBy } from "@/features/matches/lib/perspective";
import { setDetails, setScore, stageOrder } from "@/features/matches/lib/status";
import { byStart, playedBy } from "@/features/players/lib/playerMatches";
import type { MatchDetails } from "@/types/db";

const p = (id: number | undefined) => (id === undefined ? null : { id });
const game = (id: number, one: number, two: number | undefined, rest: object = {}, partners: number[] = []) =>
  ({
    match: { id, round: 1, table_name: null, walkover: false, ...rest },
    player1: p(one),
    player2: p(two),
    partner1: p(partners[0]),
    partner2: p(partners[1]),
    sets: [
      { player1_score: 11, player2_score: 4 },
      { player1_score: 9, player2_score: 11 },
      { player1_score: 11, player2_score: 6 },
    ],
  }) as unknown as MatchDetails;

const ko = (round: number) =>
  stageOrder({ match: { match_type: "ko", round, place: 1 }, ko_rounds: 3 } as unknown as MatchDetails);

describe("matches of a player", () => {
  it("reads from the player's side", () => {
    const match = game(1, 10, 20);
    expect(setScore(seenBy(match, 10))).toBe("2:1");
    expect(setScore(seenBy(match, 20))).toBe("1:2");
    expect(setDetails(seenBy(match, 20))).toBe("4:11, 11:9, 6:11");
    expect(seenBy(match, 20).player2?.id).toBe(10);
  });

  it("finds the partner of a pair and turns the match for them too", () => {
    const match = game(1, 10, 20, {}, [11, 21]);
    expect(playedBy(match, new Set([21]))).toBe(21);
    expect(playedBy(match, new Set([99]))).toBeUndefined();
    expect(seenBy(match, 21).player1?.id).toBe(20);
  });

  it("lists the running match first and one without an opponent last", () => {
    const matches = [game(1, 10, undefined), game(2, 10, 30), game(3, 10, 40), game(4, 10, 50, { table_name: "2" })];
    const start = new Map([
      [2, 200],
      [3, 100],
    ]);
    expect(matches.toSorted(byStart((m) => start.get(m.match.id))).map((m) => m.match.id)).toEqual([4, 3, 2, 1]);
  });

  it("sorts the rounds of a KO as they are played", () => {
    expect([ko(3), ko(1), ko(2)].toSorted((a, b) => a.localeCompare(b))).toEqual([ko(1), ko(2), ko(3)]);
  });
});
