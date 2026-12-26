import { describe, expect, it } from "vitest";
import { linkOf } from "@/features/ko/lib/links";
import type { MatchDetails } from "@/types/db";

const round = (...matches: [id: number, parent: number | null][]) =>
  matches.map(([id, parent_match_id]) => ({ match: { id, parent_match_id } }) as MatchDetails);

describe("lines between the rounds of a bracket", () => {
  it("joins two matches into one", () => {
    const [semis, final] = [round([1, 9], [2, 9]), round([9, null])];
    expect(linkOf(semis, final)).toBe("pairs");
    expect(linkOf(final, undefined)).toBeUndefined();
  });

  it("goes straight on where a round has as many matches as the next", () => {
    expect(linkOf(round([1, 5], [2, 6]), round([5, 7], [6, 7]))).toBe("straight");
  });

  it("draws nothing rather than a line to the wrong match", () => {
    expect(linkOf(round([1, 6], [2, 5]), round([5, 7], [6, 7]))).toBeUndefined();
  });
});
