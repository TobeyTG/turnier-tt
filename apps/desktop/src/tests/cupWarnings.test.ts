import { describe, expect, it } from "vitest";
import { cupWarnings } from "@/features/cup/lib/warnings";
import type { Participant_Serialize as Participant } from "@/bindings";

const from = (...clubs: string[]) => clubs.map((club) => ({ player: { club } }) as unknown as Participant);

describe("cupWarnings", () => {
  it("flags one club, a club with half the field and 5–8 players", () => {
    expect(cupWarnings(from(...Array(9).fill("A")))).toEqual([
      "Alle Spieler kommen aus einem Verein (HTTV: mindestens 2).",
    ]);
    expect(cupWarnings(from("A", "A", "A", "A", "A", "B", "C", "D", "E", "F"))).toEqual([
      "5 von 10 Spielern kommen aus A (TTVN: weniger als die Hälfte).",
    ]);
    expect(cupWarnings(from("A", "B", "C", "D", "E", "F"))[0]).toContain("5–8 Spielern");
    expect(cupWarnings(from("A", "B", "C", "D", "A", "B", "C", "D", "E"))).toEqual([]);
  });
});
