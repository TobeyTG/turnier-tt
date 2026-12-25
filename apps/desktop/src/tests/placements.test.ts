import { describe, expect, it } from "vitest";
import { placements } from "@/features/ko/lib/places";
import type { MatchDetails } from "@/types/db";

const m = (id: number, parent: number | null, p1: number, p2: number, winner: number, third_place = false) =>
  ({
    match: { id, parent_match_id: parent, done: true, winner, third_place },
    player1: { id: p1 },
    player2: { id: p2 },
    partner1: null,
    partner2: null,
  }) as unknown as MatchDetails;

const b = (match: MatchDetails, bracket: string, round: number) =>
  ({ ...match, match: { ...match.match, bracket, round } }) as MatchDetails;

const places = (ko: MatchDetails[]) => placements(ko).map((p) => [p.place, p.player.id]);

describe("placements", () => {
  it("shares 3rd place between the semifinal losers", () => {
    expect(places([m(1, null, 1, 3, 3), m(2, 1, 1, 2, 1), m(3, 1, 3, 4, 3)])).toEqual([
      [1, 3],
      [2, 1],
      [3, 2],
      [3, 4],
    ]);
  });

  it("takes 3rd and 4th from the match for 3rd place", () => {
    const ko = [m(1, null, 1, 3, 1), m(2, 1, 1, 2, 1), m(3, 1, 3, 4, 3), m(4, null, 2, 4, 4, true)];
    expect(places(ko)).toEqual([
      [1, 1],
      [2, 3],
      [3, 4],
      [4, 2],
    ]);
  });

  it("reads every placement bracket's final, a bye included", () => {
    const fifth = {
      ...m(5, null, 5, 0, 5),
      player2: null,
      match: { id: 5, parent_match_id: null, done: true, winner: 5, place: 5 },
    };
    const ko = [m(1, null, 1, 3, 1), m(2, 1, 1, 2, 1), m(3, 1, 3, 4, 3), m(4, null, 2, 4, 4, true), fifth as never];
    expect(places(ko)).toEqual([
      [1, 1],
      [2, 3],
      [3, 4],
      [4, 2],
      [5, 5],
    ]);
  });

  it("is empty until the final is played", () => {
    expect(
      placements([{ ...m(1, null, 1, 2, 1), match: { id: 1, parent_match_id: null, done: false } } as never]),
    ).toEqual([]);
  });

  it("ranks a double KO by the deciding final, then backwards through the losers bracket", () => {
    // 4 players: 1 beats 2 and 3 in the winners bracket; 3 beats 4, then 2; 1 beats 3 in the final.
    const ko = [
      m(1, null, 1, 3, 1),
      b(m(2, null, 1, 3, 1), "final", 3),
      b(m(3, 2, 3, 4, 3), "losers", 1),
      b(m(4, 2, 3, 2, 3), "losers", 2),
    ];
    expect(places(ko)).toEqual([
      [1, 1],
      [2, 3],
      [3, 2],
      [4, 4],
    ]);
    const rematch = b(m(5, null, 3, 1, 3), "rematch", 4);
    expect(places([...ko, rematch]).slice(0, 2)).toEqual([
      [1, 3],
      [2, 1],
    ]);
  });
});
