import { dragByKeys, dragTo, goTo, invoke, seedDivisionWithPlayers } from "../helpers.ts";

const lock = () => $('[data-testid="table-1"] svg.lucide-lock');
const waiting = () => $$('[data-testid^="match-"]');

describe("hall", () => {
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

  it("arranges the tables like the hall and goes back to the order of the numbers", async () => {
    await $("button=Anordnen").click();
    await dragTo($('[data-testid="place-1"]'), $('[data-testid="cell-6-2"]'));
    await expect($('[data-testid="cell-6-2"] [data-testid="place-1"]')).toBeExisting();
    // Onto a taken cell: the two tables swap.
    await dragTo($('[data-testid="place-2"]'), $('[data-testid="cell-2-0"]'));
    await expect($('[data-testid="cell-1-0"] [data-testid="place-3"]')).toBeExisting();
    // By keyboard, down and back up again.
    await dragByKeys($('[data-testid="place-4"]'), "ArrowDown");
    await expect($('[data-testid="cell-3-1"] [data-testid="place-4"]')).toBeExisting();
    await dragByKeys($('[data-testid="place-4"]'), "ArrowUp");
    await expect($('[data-testid="cell-3-0"] [data-testid="place-4"]')).toBeExisting();
    await $("button=Fertig").click();

    await expect($('[data-testid="hall-layout"]')).toBeExisting();
    const tables = await invoke<{ number: number }[]>("get_hall_tables");
    expect(tables.find((t) => t.number === 1)).toEqual({ number: 1, locked: true, grid_column: 6, grid_row: 2 });

    await $("button=Anordnen").click();
    await $("button=Nach Nummern ordnen").click();
    await $('[role="alertdialog"]').$("button=Ordnen").click();
    await expect($('[data-testid="table-1"]')).toBeDisplayed();
    await expect($('[data-testid="hall-layout"]')).not.toBeExisting();
    await expect(lock()).toBeExisting();
  });
});
