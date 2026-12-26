import { describe, expect, it } from "vitest";
import { stageLabel } from "@/features/matches/lib/status";
import type { MatchDetails } from "@/types/db";
import { playerName } from "@/utils/format";
import wording from "./sheetWording.json";

type Name = string[] | null;
const player = (name: Name) =>
  name && ({ first_name: name[0], last_name: name[1] } as NonNullable<MatchDetails["player1"]>);

/** `score_sheet.rs` words the A6 sheet by itself and is tested with the same cases. */
describe("wording shared with the A6 sheet", () => {
  it.each(wording.stages)("names the round $label", ({ label, match, ...stage }) => {
    const details = {
      match: { match_type: "ko", round: 2, parent_match_id: 9, third_place: false, place: null, ...match },
      group: "group" in stage ? { name: stage.group } : null,
      division: "system" in stage ? { system: stage.system } : null,
      ko_rounds: "ko_rounds" in stage ? stage.ko_rounds : null,
    } as unknown as MatchDetails;
    expect(stageLabel(details)).toBe(label);
  });

  it.each(wording.names)("names the entrant $label", ({ label, ...entrant }) => {
    expect(playerName(player(entrant.player), player(entrant.partner))).toBe(label);
  });
});
