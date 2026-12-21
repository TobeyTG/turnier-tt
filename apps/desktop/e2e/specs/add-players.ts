import { goTo, invoke, seedDivisionWithPlayers } from "../helpers.ts";

const bodyText = () => browser.execute(() => document.body.textContent ?? "");

describe("adding players to a class", () => {
  it("registers several existing players at once and greys out misfits", async () => {
    const divisionId = await seedDivisionWithPlayers("Aufnahme", 0, { settings: { ttr_until: 1500 } });
    for (const [first_name, ttr] of [
      ["Zoe", 1400],
      ["Yann", 1450],
      ["Xaver", 1800],
    ] as const) {
      await invoke("save_player", {
        id: null,
        player: { first_name, last_name: "Neuling", club: "TTC Lich", birth_year: 2000, ttr, gender: "men" },
        divisionIds: [],
      });
    }

    await goTo(`/divisions/${divisionId}/players`);
    await $("button=Spieler hinzufügen").click();
    await $('[aria-label="Spieler suchen"]').setValue("Neuling");
    expect(await bodyText()).toContain("TTR 1800 (höchstens 1500)");
    await browser.saveScreenshot("/results/add-players.png");

    await $("button=Alle passenden").click();
    await $("button=2 hinzufügen").click();
    await browser.waitUntil(async () => (await bodyText()).includes("2 Spieler in Aufnahme gemeldet"), {
      timeoutMsg: "no confirmation",
    });
    await expect($$("td*=Neuling")).toBeElementsArrayOfSize(2);

    // Who is in now is not offered again.
    await $('[role="dialog"]').waitForExist({ reverse: true });
    await $("button=Spieler hinzufügen").click();
    await $('[aria-label="Spieler suchen"]').setValue("Neuling");
    await expect($$('[aria-label="Spieler"] li')).toBeElementsArrayOfSize(1);
  });
});
