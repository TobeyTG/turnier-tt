import { goTo, invoke, openMatches, seedDivisionWithPlayers } from "../helpers.ts";

describe("fill free tables", () => {
  it("calls every match whose players are free, skipping locked tables", async () => {
    const divisionId = await seedDivisionWithPlayers("Mädchen", 4);
    await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 2 });
    await invoke("draw_groups", { divisionId });
    expect(await openMatches(divisionId)).toHaveLength(6);

    await goTo("/hall");
    await $('[aria-label="Tisch 1 frei"]').click({ button: "right" });
    await $('[role="menuitem"]=Tisch sperren').click();

    await $("button=Freie Tische füllen").click();
    // 4 players: only two matches can run at once.
    await expect($('[aria-label="Ergebnis Tisch 2 eintragen"]')).toBeExisting();
    await expect($('[aria-label="Ergebnis Tisch 3 eintragen"]')).toBeExisting();
    await expect($('[aria-label="Tisch 1 frei"]')).toBeExisting();
    await expect($('[aria-label="Tisch 4 frei"]')).toBeExisting();
    await expect($("button=Freie Tische füllen")).toBeDisabled();
  });
});
