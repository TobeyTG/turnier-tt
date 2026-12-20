import { goTo, invoke, seedDivisionWithPlayers } from "../helpers.ts";

describe("score sheets", () => {
  it("prints a sheet for every open match of a class, and blank ones", async () => {
    const divisionId = await seedDivisionWithPlayers("Zettel", 4);
    await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 2 });
    await invoke("draw_groups", { divisionId });

    await goTo(`/sheets?division=${divisionId}`);
    await expect($$('[aria-label="Schiedsrichterzettel"]')).toBeElementsArrayOfSize(6);
    await expect($$("td=Nr1, Spieler")).toBeElementsArrayOfSize(3);
    await expect($("button=Drucken")).toBeEnabled();

    await goTo("/sheets?blank=3");
    await expect($$('[aria-label="Schiedsrichterzettel"]')).toBeElementsArrayOfSize(3);
    await expect($("td*=Nr1")).not.toBeExisting();
  });
});
