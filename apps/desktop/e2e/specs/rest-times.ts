import { goTo, invoke, openMatches, seedDivisionWithPlayers } from "../helpers.ts";

describe("rest times", () => {
  it("shows how long the players of a waiting match have rested", async () => {
    const divisionId = await seedDivisionWithPlayers("Damen C", 3);
    await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 2 });
    await invoke("draw_groups", { divisionId });
    const [first] = await openMatches(divisionId);
    await invoke("enter_result", { matchId: first.match.id, input: "5 5 5" });

    await goTo("/hall");
    await expect($$('[data-testid^="match-"]')).toBeElementsArrayOfSize(2);
    await expect($$("span=gerade gespielt")).toBeElementsArrayOfSize(2);
  });
});
