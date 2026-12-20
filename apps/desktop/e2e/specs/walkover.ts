import { dragTo, goTo, invoke, openMatches, seedDivisionWithPlayers } from "../helpers.ts";

type Played = { match: { id: number; walkover: boolean; winner: number | null }; player2: { id: number } };

describe("walkover", () => {
  it("scores a match the opponent did not play", async () => {
    const divisionId = await seedDivisionWithPlayers("Jugend", 3);
    await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 2 });
    await invoke("draw_groups", { divisionId });
    expect(await openMatches(divisionId)).toHaveLength(3);

    await goTo("/hall");
    const row = $$('[data-testid^="match-"]')[0];
    const id = Number((await row.getAttribute("data-testid")).replace("match-", ""));
    await dragTo(row, $('[data-testid="table-1"]'));
    await $('[aria-label="Ergebnis Tisch 1 eintragen"]').click();
    await $("button=Kampflos (w.o.)").click();
    await $$('[role="menuitem"]')[1].click();
    await expect($('[role="dialog"]')).not.toBeDisplayed();
    await expect($('[aria-label="Tisch 1 frei"]')).toBeExisting();

    const played = (await invoke<Played[]>("get_all_matches_done", {})).find((m) => m.match.id === id)!;
    expect(played.match.walkover).toBe(true);
    expect(played.match.winner).toBe(played.player2.id);

    await goTo("/results");
    await expect($("td=kampflos")).toBeDisplayed();
    await expect($("td=0:3 w.o.")).toBeDisplayed();
  });
});
