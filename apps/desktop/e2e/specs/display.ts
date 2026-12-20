import { goTo, invoke, seedDivisionWithPlayers } from "../helpers.ts";

describe("display", () => {
  it("rotates the chosen classes at the chosen pace", async () => {
    const first = await seedDivisionWithPlayers("Klasse Eins", 2);
    const second = await seedDivisionWithPlayers("Klasse Zwei", 2);
    for (const divisionId of [first, second]) {
      await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 2 });
      await invoke("draw_groups", { divisionId });
    }

    await goTo(`/display?interval=5&divisions=${second}`);
    await expect($("h1")).toHaveText("Klasse Zwei");
    await browser.pause(6000);
    await expect($("h1")).toHaveText("Klasse Zwei");

    await goTo(`/display?interval=5&divisions=${first},${second}`);
    await expect($("h1")).toHaveText("Klasse Eins");
    await expect($("h1")).toHaveText("Klasse Zwei", { wait: 8000 });
  });
});
