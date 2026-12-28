import { goTo, invoke, rightClick, seedDivisionWithPlayers } from "../helpers.ts";

const lock = () => $('[data-testid="table-1"] svg.lucide-lock');
const waiting = () => $$('[data-testid^="match-"]');

describe("hall queue and locks", () => {
  it("keeps a table locked when the page is left, and calls nothing to it", async () => {
    const divisionId = await seedDivisionWithPlayers("Sperre", 3);
    await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 2 });
    await invoke("draw_groups", { divisionId });
    await goTo("/hall");
    await rightClick($('[aria-label="Tisch 1 frei"]'));
    await $('[role="menuitem"]=Tisch sperren').click();
    await expect(lock()).toBeExisting();

    await goTo("/players");
    await expect($("h1=Spieler")).toBeDisplayed();
    await goTo("/hall");
    await expect(lock()).toBeExisting();
    await $("button=Freie Tische füllen").click();
    await expect($('[aria-label="Ergebnis Tisch 2 eintragen"]')).toBeExisting();
    await expect($('[aria-label="Tisch 1 frei"]')).toBeExisting();
  });

  it("keeps the tables of a row in line when a match has run for hours", async () => {
    const [free, taken, titleFits] = await browser.execute(() => {
      document.querySelector('[data-testid="table-2"] .tabular-nums')!.textContent = "875:06";
      const [one, two] = ["Tisch 1 frei", "Ergebnis Tisch 2 eintragen"].map(
        (label) => document.querySelector(`[aria-label="${label}"]`)!.getBoundingClientRect().top,
      );
      const title = document.querySelector('[data-testid="table-2"] .font-heading')!;
      return [one, two, title.scrollWidth <= title.clientWidth];
    });
    expect(taken).toBe(free);
    expect(titleFits).toBe(true);
  });

  it("moves a match to another table without starting its clock again", async () => {
    const [{ match }] = (
      await invoke<{ match: { table_name: string | null; match_date: string } }[]>("get_all_matches_not_done")
    ).filter((m) => m.match.table_name);
    await rightClick($('[aria-label="Ergebnis Tisch 2 eintragen"]'));
    await browser.waitUntil(() => browser.execute(() => !!document.activeElement?.closest('[role="menu"]')));
    await $('[role="menuitem"]=An anderen Tisch legen…').click();
    await expect($('[role="dialog"]').$("button=Tisch 1")).not.toBeExisting();
    await $('[role="dialog"]').waitForStable();
    await $('[role="dialog"]').$("button=Tisch 4").click();
    await expect($('[data-slot="dialog-overlay"]')).not.toBeExisting();
    await expect($('[aria-label="Ergebnis Tisch 4 eintragen"]')).toBeExisting();
    await expect($('[aria-label="Tisch 2 frei"]')).toBeExisting();
    const moved = (await invoke<{ match: typeof match }[]>("get_all_matches_not_done")).find((m) => m.match.table_name);
    expect(moved?.match).toMatchObject({ table_name: "4", match_date: match.match_date });
  });

  it("says why a match cannot be called, and finds matches by name", async () => {
    // Of three players two are at the table, so both other matches wait for one of them.
    await expect(waiting()).toBeElementsArrayOfSize(2);
    await rightClick(waiting()[0]);
    await expect($('[role="menuitem"]=Aufrufen: ein Spieler spielt noch')).toBeDisplayed();
    await browser.keys("Escape");
    await expect($$('[role="menuitem"]')).toBeElementsArrayOfSize(0);

    const search = $('[aria-label="Warteschlange durchsuchen"]');
    await search.setValue("gibtesnicht");
    await expect($("p*=Kein Treffer")).toBeDisplayed();
    await expect(waiting()).toBeElementsArrayOfSize(0);
    await $('[aria-label="Suche leeren"]').click();
    await expect(search).toHaveValue("");
    await expect(search).toBeFocused();
    await expect($('[aria-label="Suche leeren"]')).not.toBeExisting();
    await expect(waiting()).toBeElementsArrayOfSize(2);
    await search.setValue("nr");
    await expect(waiting()).toBeElementsArrayOfSize(2);
  });
});
