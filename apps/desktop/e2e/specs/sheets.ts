import { choose, goTo, invoke, openMatches, seedDivisionWithPlayers } from "../helpers.ts";

/** How many of the drawn sheets carry exactly this text. */
const sheetTexts = (wanted: string) =>
  browser.execute(
    (text) => [...document.querySelectorAll("svg text")].filter((element) => element.textContent === text).length,
    wanted,
  );

describe("score sheets", () => {
  it("prints a sheet for every open match of a class, and blank ones", async () => {
    const divisionId = await seedDivisionWithPlayers("Zettel", 4);
    await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 2 });
    await invoke("draw_groups", { divisionId });

    await goTo(`/sheets?division=${divisionId}`);
    await expect($$('[aria-label="Schiedsrichterzettel"]')).toBeElementsArrayOfSize(6);
    expect(await sheetTexts("Nr1, Spieler")).toBe(3);
    await expect($("button=Drucken")).toBeEnabled();

    // No print dialog in the test. Only confirmed sheets count as printed and are left out.
    await browser.execute(() => {
      window.print = () => {};
    });
    await $("button=Drucken").click();
    await $("button=Nein, abgebrochen").click();
    await expect($$('[aria-label="Schiedsrichterzettel"]')).toBeElementsArrayOfSize(6);
    await $("button=Drucken").click();
    await $("button=Ja, gedruckt").click();
    await expect($$('[aria-label="Schiedsrichterzettel"]')).toBeElementsArrayOfSize(0);
    await $("label=Auch schon gedruckte").click();
    await expect($$('[aria-label="Schiedsrichterzettel"]')).toBeElementsArrayOfSize(6);
    await choose($('[aria-label="Runde"]'), "Runde 1");
    await expect($$('[aria-label="Schiedsrichterzettel"]')).toBeElementsArrayOfSize(2);

    const [first] = await openMatches(divisionId);
    await goTo(`/sheets?match=${first.match.id}`);
    await expect($$('[aria-label="Schiedsrichterzettel"]')).toBeElementsArrayOfSize(1);

    await goTo("/sheets?blank=3");
    await expect($$('[aria-label="Schiedsrichterzettel"]')).toBeElementsArrayOfSize(3);
    expect(await sheetTexts("Nr1, Spieler")).toBe(0);
  });

  it("opens blank sheets in a window of their own that refreshes without a permission error", async () => {
    const main = await browser.getWindowHandle();
    await goTo("/hall");
    await $("button=Leere Zettel").click();
    await browser.waitUntil(async () => (await browser.getWindowHandles()).length > 1, {
      timeoutMsg: "no sheets window opened",
    });
    const sheets = (await browser.getWindowHandles()).find((handle) => handle !== main)!;
    await browser.switchToWindow(sheets);
    await expect($$('[aria-label="Schiedsrichterzettel"]')).toBeElementsArrayOfSize(8);
    await browser.pause(500);
    const text = await browser.execute(() => document.body.textContent ?? "");
    expect(text).not.toContain("nicht ausführen");
    expect(text).not.toContain("not allowed");
    await browser.closeWindow();
    await browser.switchToWindow(main);
  });
});
