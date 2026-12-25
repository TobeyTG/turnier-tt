import { goTo, invoke, openMatches, seedDivisionWithPlayers } from "../helpers.ts";

// WebKit's getText skips truncated text.
const text = (label: string) => $(`[aria-label="${label}"]`).getProperty("textContent");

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

  it("lists who is registered while a class is not drawn yet", async () => {
    const divisionId = await seedDivisionWithPlayers("Klasse Offen", 3);
    await goTo(`/display?interval=5&divisions=${divisionId}`);
    await expect($("h1")).toHaveText("Klasse Offen");
    await expect($('[aria-label="Meldeliste"]').$$("li")).toBeElementsArrayOfSize(3);
  });

  it("shows the next matches under the groups and a slide with the tables in use", async () => {
    const divisionId = await seedDivisionWithPlayers("Klasse Drei", 3);
    await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 2 });
    await invoke("draw_groups", { divisionId });
    const [first] = await openMatches(divisionId);
    await invoke("assign_table", { matchId: first.match.id, table: "2" });

    await goTo(`/display?interval=5&divisions=${divisionId}&content=groups,next,tables`);
    await expect($("h1")).toHaveText("Klasse Drei");
    await expect($('[aria-label="Nächste Spiele"]').$$("li")).toBeElementsArrayOfSize(2);
    await expect($("h1")).toHaveText("Tische", { wait: 8000 });
    expect(await text("Tisch 2")).toContain("Klasse Drei");
    expect(await text("Tisch 1")).toContain("frei");
  });
});
