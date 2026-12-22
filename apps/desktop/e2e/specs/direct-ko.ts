import { goTo, invoke, play, seedDivisionWithPlayers } from "../helpers.ts";

type Entrant = { player: { last_name: string }; group: string | null };

describe("direct KO qualifiers", () => {
  it("keeps a directly qualified player out of the groups and seeds them first in the KO", async () => {
    const divisionId = await seedDivisionWithPlayers("Direkt", 5);
    await goTo(`/divisions/${divisionId}/players`);
    await $('[aria-label="Nr1, Spieler direkt ins KO"]').click();
    await expect($('[aria-label="Nr1, Spieler direkt ins KO"]')).toHaveAttribute("aria-checked", "true");

    await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 2 });
    await invoke("draw_groups", { divisionId });
    await goTo(`/divisions/${divisionId}/groups`);
    await expect($('[data-testid="group-A"]')).toHaveText(expect.stringContaining("4 Spieler"));

    await play(6);
    const entrants = await invoke<Entrant[]>("get_ko_entrants", { divisionId });
    expect(entrants).toHaveLength(3);
    expect(entrants[0]).toMatchObject({ player: { last_name: "Nr1" }, group: null });

    await goTo(`/divisions/${divisionId}/ko`);
    await $("button=KO auslosen (gesetzt)").click();
    // Top seed: a bye straight into the final, the other semifinal is the two group players.
    await expect($$("h3")[0]).toHaveText("Halbfinale");
    const page = await browser.execute(() => document.body.textContent ?? "");
    expect(page).toMatch(/#1\s*Nr1, Spieler/);
  });
});
