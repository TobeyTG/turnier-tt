import { goTo, seedDivisionWithPlayers } from "../helpers.ts";

describe("participants", () => {
  it("hides the club column while seeding", async () => {
    const divisionId = await seedDivisionWithPlayers("Damen B", 2);
    await goTo(`/divisions/${divisionId}/players`);
    await expect($("td=Verein 1")).toBeDisplayed();

    await $("button=Vereine ausblenden").click();
    await expect($("td=Verein 1")).not.toBeExisting();
    await expect($("th*=Verein")).not.toBeExisting();
    await expect($("td*=Nr1")).toBeDisplayed();

    await $("button=Vereine ausblenden").click();
    await expect($("td=Verein 1")).toBeDisplayed();
  });
});
