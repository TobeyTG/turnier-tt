import { describe, expect, it } from "vitest";
import { matchesSearch } from "@/utils/search";

describe("matchesSearch", () => {
  const match = "Timo Boll TTC Nord Ma Long Herren A Gruppe B";

  it("finds a match by both players in any order", () => {
    expect(matchesSearch(match, "boll ma")).toBe(true);
    expect(matchesSearch(match, "long timo")).toBe(true);
  });

  it("needs every word", () => {
    expect(matchesSearch(match, "boll ovtcharov")).toBe(false);
  });

  it("ignores case, umlauts and extra spaces", () => {
    expect(matchesSearch("Jörg Müller", "  muller   JORG ")).toBe(true);
  });

  it("matches everything for an empty query", () => {
    expect(matchesSearch(match, "  ")).toBe(true);
  });
});
