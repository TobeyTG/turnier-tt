import { goTo, invoke, seedDivisionWithPlayers } from "../helpers.ts";

const lock = () => $('[data-testid="table-1"] svg.lucide-lock');
const waiting = () => $$('[data-testid^="match-"]');

describe("hall queue and locks", () => {
  it("keeps a table locked when the page is left, and calls nothing to it", async () => {
    const divisionId = await seedDivisionWithPlayers("Sperre", 3);
    await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 2 });
    await invoke("draw_groups", { divisionId });
    await goTo("/hall");
    await $('[aria-label="Tisch 1 frei"]').click({ button: "right" });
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

  it("says why a match cannot be called, and finds matches by name", async () => {
    // Of three players two are at the table, so both other matches wait for one of them.
    await expect(waiting()).toBeElementsArrayOfSize(2);
    await waiting()[0].click({ button: "right" });
    await expect($('[role="menuitem"]=Aufrufen: ein Spieler spielt noch')).toBeDisplayed();
    await browser.keys("Escape");
    await expect($$('[role="menuitem"]')).toBeElementsArrayOfSize(0);

    const search = $('[aria-label="Warteschlange durchsuchen"]');
    await search.setValue("gibtesnicht");
    await expect($("p*=Kein Treffer")).toBeDisplayed();
    await expect(waiting()).toBeElementsArrayOfSize(0);
    await search.setValue("nr");
    await expect(waiting()).toBeElementsArrayOfSize(2);
  });
});
