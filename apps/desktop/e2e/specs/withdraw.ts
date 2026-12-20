import { goTo, invoke, openMatches, seedDivisionWithPlayers } from "../helpers.ts";

describe("withdraw", () => {
  it("gives the remaining matches of an injured player to the opponents", async () => {
    const divisionId = await seedDivisionWithPlayers("Herren B", 3);
    await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 2 });
    await invoke("draw_groups", { divisionId });
    expect(await openMatches(divisionId)).toHaveLength(3);

    await goTo(`/divisions/${divisionId}/players`);
    await $("//tr[td[contains(., 'Nr1')]]//button[normalize-space()='Zurückziehen']").click();
    await $('[role="alertdialog"]').$("button=Zurückziehen").click();
    await expect($("//tr[td[contains(., 'Nr1')]]//span[normalize-space()='zurückgezogen']")).toBeDisplayed();

    await browser.waitUntil(async () => (await openMatches(divisionId)).length === 1, {
      timeoutMsg: "the two matches of the withdrawn player are still open",
    });

    await goTo("/results");
    await expect($$("td=kampflos")).toBeElementsArrayOfSize(2);
  });
});
