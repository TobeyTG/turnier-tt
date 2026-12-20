import { invoke, play, seedDivisionWithPlayers } from "../helpers.ts";

describe("end of the group phase", () => {
  it("offers the KO draw after the last group match", async () => {
    const divisionId = await seedDivisionWithPlayers("Schüler", 3);
    await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 2 });
    await invoke("draw_groups", { divisionId });

    await play(3);
    await browser.waitUntil(
      async () =>
        (await browser.execute(() => document.body.textContent ?? "")).includes("Gruppenphase Schüler beendet"),
      { timeoutMsg: "no toast offering the KO draw" },
    );
    await $("button=KO auslosen").click();
    await expect(browser).toHaveUrl(expect.stringContaining(`/divisions/${divisionId}/ko`));
    await expect($("button=KO auslosen (gesetzt)")).toBeDisplayed();
  });
});
