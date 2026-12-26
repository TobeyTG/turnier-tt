import { goTo, play, seedDivisionWithPlayers } from "../helpers.ts";

describe("match for 3rd place", () => {
  it("lets the semifinal losers play for 3rd place", async () => {
    const divisionId = await seedDivisionWithPlayers("Damen", 4, { settings: { play_out_third_place: true } });
    await goTo(`/divisions/${divisionId}/ko`);
    await $("button=KO auslosen (gesetzt)").click();
    await expect($("button=Neu auslosen (gesetzt)")).toBeDisplayed();
    await expect($$('[data-testid="bracket-line"]')).toBeElementsArrayOfSize(2);
    await expect($("h3=Spiel um Platz 3")).toBeDisplayed();

    await play(4);

    await goTo("/results");
    await expect($("td=Spiel um Platz 3")).toBeDisplayed();

    await goTo(`/divisions/${divisionId}/ko`);
    const podium = $('[aria-label="Platzierungen"]');
    await expect(podium.$$("li")).toBeElementsArrayOfSize(4);
    await expect(podium.$$("span=4.")).toBeElementsArrayOfSize(1);
    await goTo(`/print/${divisionId}`);
    await expect($('[aria-label="Platzierungen"]').$$("li")).toBeElementsArrayOfSize(4);

    await goTo("/");
    const overview = await browser.execute(() => document.body.textContent ?? "");
    expect(overview).toContain("4 gemeldet · 0 anwesend");
    await expect($("//*[normalize-space()='beendet' and not(*)]")).toBeDisplayed();
  });
});
