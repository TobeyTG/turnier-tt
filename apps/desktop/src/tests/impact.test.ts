import { describe, expect, it } from "vitest";
import { impactOf, impactText, losesData } from "@/features/matches/lib/impact";
import type { MatchDetails } from "@/types/db";

const m = (done: boolean, table: string | null = null, players = true) =>
  ({
    match: { done, table_name: table },
    player1: players ? { id: 1 } : null,
    player2: players ? { id: 2 } : { id: 2 },
  }) as unknown as MatchDetails;

describe("impact", () => {
  it("counts results and running games, not byes", () => {
    const impact = impactOf([m(true), m(true), m(false, "3"), m(false), m(true, null, false)]);
    expect(impact).toEqual({ matches: 4, played: 2, running: 1 });
    expect(losesData(impact)).toBe(true);
    expect(impactText(impact)).toBe(
      "4 Spiele werden gelöscht: 2 Ergebnisse gehen verloren, 1 laufendes Spiel wird am Tisch abgebrochen.",
    );
  });

  it("says nothing is lost when only open matches go", () => {
    const impact = impactOf([m(false)]);
    expect(losesData(impact)).toBe(false);
    expect(impactText(impact)).toBe("1 Spiel wird gelöscht.");
    expect(impactText(impactOf([]))).toBe("");
  });
});
