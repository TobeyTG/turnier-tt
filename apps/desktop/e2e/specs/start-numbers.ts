import { goTo, seedDivisionWithPlayers } from "../helpers.ts";

describe("start numbers", () => {
  it("numbers the players by name", async () => {
    await seedDivisionWithPlayers("Herren C", 3);
    await goTo("/players");
    await expect($("th*=Nr.")).not.toBeExisting();

    await $('button[aria-label="Weitere Aktionen"]').click();
    await $("div=Startnummern vergeben").click();
    await expect($("th*=Nr.")).toBeDisplayed();
    await expect($("//tr[td[normalize-space()='Nr2']]/td[1]")).toHaveText("2");

    await $("input[placeholder='Suchen…']").setValue("3");
    await expect($$("tbody tr")).toBeElementsArrayOfSize(1);
  });
});
