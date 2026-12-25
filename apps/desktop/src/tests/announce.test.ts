import { callText } from "@/features/hall/lib/announce";
import type { MatchDetails } from "@/types/db";
import { describe, expect, it } from "vitest";

const person = (first_name: string, last_name: string) => ({ first_name, last_name });

describe("callText", () => {
  it("names the table, both sides with partners, and the class", () => {
    const m = {
      player1: person("Timo", "Boll"),
      partner1: person("Patrick", "Franziska"),
      player2: person("Dang", "Qiu"),
      partner2: null,
      division: { name: "Herren A" },
    } as unknown as MatchDetails;
    expect(callText(m, "4")).toBe("Tisch 4. Timo Boll und Patrick Franziska gegen Dang Qiu. Herren A");
  });
});
