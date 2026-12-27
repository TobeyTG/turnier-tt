import { goTo, invoke, seedDivisionWithPlayers } from "../helpers.ts";

const width = () => $('[data-testid="table-1"]').getSize("width");
const overflows = () =>
  browser.execute(() => {
    const scroller = document.querySelector('[data-testid="hall-layout"]')!.parentElement!;
    return scroller.scrollWidth > scroller.clientWidth;
  });

describe("size of the tables", () => {
  it("makes them smaller and larger, and remembers it", async () => {
    const divisionId = await seedDivisionWithPlayers("Zoom", 8);
    await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 2 });
    await invoke("draw_groups", { divisionId });
    await goTo("/hall");
    await $("button=Freie Tische füllen").click();
    await expect($('[aria-label="Ergebnis Tisch 4 eintragen"]')).toBeExisting();
    await expect($("button=Einpassen")).toBeDisabled();
    const fitted = await width();

    await $('[aria-label="Tische kleiner"]').click();
    const smaller = await width();
    expect(smaller).toBeLessThan(fitted);
    await goTo("/players");
    await expect($("h1=Spieler")).toBeDisplayed();
    await goTo("/hall");
    expect(await width()).toBe(smaller);

    while (await $('[aria-label="Tische kleiner"]').isEnabled()) await $('[aria-label="Tische kleiner"]').click();
    await $('[aria-label="Tische größer"]').click();
    expect(await width()).toBeLessThan(smaller);
    await $("button=Einpassen").click();
    expect(await width()).toBe(fitted);
  });

  it("fits a wide hall into the window", async () => {
    const tables = Array.from({ length: 10 }, (_, i) => ({ number: i + 1, column: i % 8, row: Math.floor(i / 8) }));
    await invoke("arrange_tables", { positions: tables });
    await expect($('[data-testid="hall-layout"]')).toBeExisting();
    expect(await overflows()).toBe(false);
    await $('[aria-label="Tische größer"]').click();
    await $('[aria-label="Tische größer"]').click();
    expect(await overflows()).toBe(true);
    await $("button=Einpassen").click();
    expect(await overflows()).toBe(false);
  });
});
