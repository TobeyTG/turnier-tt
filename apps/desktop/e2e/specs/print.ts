import { goTo, invoke, play, seedDivisionWithPlayers } from "../helpers.ts";

describe("print", () => {
  it("lays out participants, group table with match plan and results for paper", async () => {
    const divisionId = await seedDivisionWithPlayers("Senioren B", 4);
    await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 2 });
    await invoke("draw_groups", { divisionId });
    await play(6);

    await goTo(`/print/${divisionId}`);
    await expect($("h1=Senioren B")).toBeDisplayed();
    await expect($("h2=Teilnehmer")).toBeDisplayed();
    await expect($('[data-testid="group-A"]')).toBeDisplayed();
    const plan = $('[aria-label="Spielplan Gruppe A"]');
    await expect(plan.$$("tr")).toBeElementsArrayOfSize(6);
    await expect(plan.$$("td=3:0")).toBeElementsArrayOfSize(6);
    await expect($("button=Drucken")).toBeDisplayed();
    await expect($("nav")).not.toBeExisting();
  });

  it("prints a group of ten or more on a landscape page", async () => {
    const divisionId = await seedDivisionWithPlayers("Herren A", 10);
    await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 2 });
    await invoke("draw_groups", { divisionId });

    await goTo(`/print/${divisionId}`);
    await expect($('section[data-landscape="true"]')).toExist();
  });
});
