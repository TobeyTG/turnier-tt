import { goTo, invoke, seedDivisionWithPlayers } from "../helpers.ts";

describe("first steps", () => {
  it("ticks off each step from the tournament and leaves once a class is drawn", async () => {
    const divisionId = await seedDivisionWithPlayers("Einsteiger", 4);
    await goTo("/");
    const steps = $('[aria-label="Erste Schritte"]');
    await expect(steps.$$('[aria-label="erledigt"]')).toBeElementsArrayOfSize(2);
    await steps.$("a*=Erste Spielklasse auslosen").click();
    await expect($("h1*=Einsteiger")).toBeDisplayed();

    await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 2 });
    await invoke("draw_groups", { divisionId });
    await goTo("/");
    await expect($('[aria-label="Erste Schritte"]')).not.toBeExisting();
  });
});
