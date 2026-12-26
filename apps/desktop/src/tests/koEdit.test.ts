import { describe, expect, it } from "vitest";
import { pairingNotes } from "@/features/ko/lib/notes";
import { droppedSlot, poolId, slotId } from "@/features/ko/lib/slotIds";
import type { MatchDetails } from "@/types/db";

const p = (id: number, club: string | null = null) => ({ id, club });
const game = (
  id: number,
  one: object | null,
  two: object | null,
  planned_at: string | null = null,
  partner1?: object,
) =>
  ({
    match: { id, planned_at, match_type: "ko" },
    division: { win_sets: 3, match_minutes: null },
    player1: one,
    player2: two,
    partner1: partner1 ?? null,
    partner2: null,
  }) as unknown as MatchDetails;
const none = new Map<number, string | null>();

describe("editing the KO bracket", () => {
  it("notes the same club, also of a partner, but not a missing one", () => {
    expect(pairingNotes(game(1, p(1, "TTC"), p(2, "TTC")), none, [])).toEqual(["gleicher Verein"]);
    expect(pairingNotes(game(1, p(1, "A"), p(2, "TTC"), null, p(3, "TTC")), none, [])).toEqual(["gleicher Verein"]);
    expect(pairingNotes(game(1, p(1), p(2)), none, [])).toEqual([]);
    expect(pairingNotes(game(1, p(1, "TTC"), null), none, [])).toEqual([]);
  });

  it("notes the same group, but not two without one", () => {
    const groups = new Map([
      [1, "A"],
      [2, "A"],
      [3, null],
      [4, null],
    ]);
    expect(pairingNotes(game(1, p(1), p(2)), groups, [])).toEqual(["gleiche Gruppe"]);
    expect(pairingNotes(game(1, p(3), p(4)), groups, [])).toEqual([]);
  });

  it("notes a player who is planned elsewhere before the match is over", () => {
    const match = game(1, p(1), p(2), "2026-12-27T10:00");
    const late = "Zeitplan überschneidet sich";
    expect(pairingNotes(match, none, [match, game(2, p(2), p(3), "2026-12-27T10:15")])).toEqual([late]);
    expect(pairingNotes(match, none, [game(2, p(2), p(3), "2026-12-27T09:45")])).toEqual([late]);
    expect(pairingNotes(match, none, [game(2, p(2), p(3), "2026-12-27T10:20")])).toEqual([]);
    expect(pairingNotes(match, none, [game(2, p(4), p(3), "2026-12-27T10:00")])).toEqual([]);
    expect(pairingNotes(match, none, [game(2, p(2), p(3))])).toEqual([]);
  });

  it("looks at the next round after a bye", () => {
    const bye = game(1, p(1), null);
    Object.assign(bye.match, { parent_match_id: 5, done: true });
    const next = game(5, p(1), null, "2026-12-27T11:00");
    const other = game(9, p(1), p(3), "2026-12-27T11:10");
    expect(pairingNotes(bye, none, [next, other])).toEqual(["Zeitplan überschneidet sich"]);
    expect(pairingNotes(bye, none, [next])).toEqual([]);
  });

  it("reads where a player was dropped", () => {
    expect(droppedSlot(slotId(7, "player2"))).toEqual({ match_id: 7, side: "player2" });
    expect(droppedSlot(poolId)).toBeNull();
    expect(droppedSlot(undefined)).toBeUndefined();
    expect(droppedSlot("group-3")).toBeUndefined();
  });
});
