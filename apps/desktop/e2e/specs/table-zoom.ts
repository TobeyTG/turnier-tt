import { goTo, invoke, seedDivisionWithPlayers } from "../helpers.ts";

const width = () => $('[data-testid="table-1"]').getSize("width");
const overflows = () =>
  browser.execute(() => {
    const scroller = document.querySelector('[data-testid="hall-layout"]')!.parentElement!;
    return scroller.scrollWidth > scroller.clientWidth;
  });

const bottomOf = (table: number) =>
  browser.execute(
    (selector) => document.querySelector(selector)!.getBoundingClientRect().bottom + window.scrollY,
    `[data-testid="table-${table}"]`,
  );
const setTables = async (table_number: number) => {
  const { uuid } = await invoke<{ uuid: string }>("get_tournament");
  await invoke("change_tournament", { uuid, change: { table_number } });
};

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

  it("fits many rows into the height of the window, and follows it", async () => {
    await invoke("arrange_tables", { positions: [] });
    await expect($('[data-testid="hall-list"]')).toBeExisting();
    const height = await browser.execute(() => window.innerHeight);
    const few = await width();
    await setTables(24);
    await expect($('[data-testid="table-24"]')).toBeExisting();
    expect(await width()).toBeLessThan(few);
    expect(await bottomOf(24)).toBeLessThanOrEqual(height);

    const before = await width();
    await browser.setWindowSize(1600, 800);
    await browser.waitUntil(async () => (await width()) < before);
    expect(await bottomOf(24)).toBeLessThanOrEqual(await browser.execute(() => window.innerHeight));

    // Too many to be legible in one window: they scroll.
    await setTables(100);
    await expect($('[data-testid="table-100"]')).toBeExisting();
    expect(await width()).toBeGreaterThanOrEqual(6 * 16);
    expect(await bottomOf(100)).toBeGreaterThan(800);
    await browser.setWindowSize(1600, 1000);
    await setTables(10);
    await expect($('[data-testid="table-100"]')).not.toBeExisting();
    await browser.waitUntil(async () => (await width()) === few);
  });

  it("keeps the height of a table when its match ends", async () => {
    const table = $('[data-testid="table-1"]');
    const height = await table.getSize("height");
    const played = await invoke<{ match: { id: number; table_name: string | null } }[]>("get_all_matches_not_done");
    const { match } = played.find((m) => m.match.table_name === "1")!;
    await invoke("assign_table", { matchId: match.id, table: null });
    await expect($('[aria-label="Tisch 1 frei"]')).toBeExisting();
    expect(await table.getSize("height")).toBe(height);
  });
});
