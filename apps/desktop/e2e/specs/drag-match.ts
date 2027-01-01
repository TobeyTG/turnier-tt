import { goTo, invoke, type MatchDetails, openMatches, seedDivisionWithPlayers } from "../helpers.ts";

const free = () => $$('[data-testid^="match-"]:not([aria-disabled="true"])');

const playersOf = (m: MatchDetails) => [m.player1!.id, m.player2!.id];

/** Holds the first free match over table 6 and returns its id. */
async function holdOverTable6() {
  const row = free()[0];
  const id = Number((await row.getAttribute("data-testid")).replace("match-", ""));
  await browser
    .action("pointer")
    .move({ origin: await row })
    .down()
    .move({ origin: await row, x: 10, y: 10, duration: 100 })
    .move({ origin: await $('[data-testid="table-6"]'), duration: 200 })
    .perform(true);
  await expect($('[data-testid="drag-card"]')).toBeDisplayed();
  return id;
}

async function expectNothingDropped() {
  await browser.action("pointer").up().perform();
  await browser.waitUntil(
    () =>
      browser.execute(() =>
        Boolean(document.querySelector('[id^="DndLiveRegion"]')?.textContent?.includes("Abgebrochen")),
      ),
    { timeoutMsg: "the drop was not announced as cancelled" },
  );
  await expect($('[aria-label="Tisch 6 frei"]')).toBeExisting();
}

describe("dragging a match", () => {
  let divisionId: number;
  before(async () => {
    divisionId = await seedDivisionWithPlayers("Ziehen", 6);
    await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 2 });
    await invoke("draw_groups", { divisionId });
    await goTo("/hall");
  });

  it("keeps the middle of the card under the grabbing hand, even when the list moves up", async () => {
    const rows = $$('[data-testid^="match-"]');
    await expect(rows).toBeElementsArrayOfSize({ gte: 2 });
    const first = (await rows[0].getAttribute("data-testid")).replace("match-", "");
    const { x, y } = await rows[1].getLocation();
    const [startX, startY] = [Math.round(x) + 20, Math.round(y) + 10];
    const [toX, toY] = [startX + 500, startY + 60];
    await browser
      .action("pointer")
      .move({ x: startX, y: startY })
      .down()
      .move({ x: startX + 10, y: startY, duration: 100 })
      .move({ x: toX, y: toY, duration: 200 })
      .pause(200)
      .perform(true);
    await invoke("assign_table", { matchId: Number(first), table: "1" });
    await expect($(`[data-testid="match-${first}"]`)).not.toBeExisting();
    await browser.pause(200);
    await browser.saveScreenshot("/results/drag-match.png");
    const card = await browser.execute(
      (px, py) => {
        const under = document.elementFromPoint(px, py)!;
        const box = under.closest('[data-testid="drag-card"]')?.getBoundingClientRect();
        return {
          cursor: getComputedStyle(under).cursor,
          x: box && Math.round(box.left + box.width / 2 - px),
          y: box && Math.round(box.top + box.height / 2 - py),
        };
      },
      toX,
      toY,
    );
    await browser.keys("Escape");
    await browser.action("pointer").up().perform();
    expect(card.cursor).toBe("grabbing");
    expect(Math.abs(card.x ?? Infinity)).toBeLessThan(2);
    expect(Math.abs(card.y ?? Infinity)).toBeLessThan(2);
  });

  it("drops nothing when another computer has called the match meanwhile", async () => {
    const id = await holdOverTable6();
    await invoke("assign_table", { matchId: id, table: "3" });
    await expect($('[aria-label="Ergebnis Tisch 3 eintragen"]')).toBeExisting();
    await expectNothingDropped();
    await expect($('[aria-label="Ergebnis Tisch 3 eintragen"]')).toBeExisting();
    await invoke("assign_table", { matchId: id, table: null });
    await expect($('[aria-label="Tisch 3 frei"]')).toBeExisting();
  });

  it("drops nothing when another computer has called one of the players meanwhile", async () => {
    const id = await holdOverTable6();
    const matches = await openMatches(divisionId);
    const dragged = playersOf(matches.find((m) => m.match.id === id)!);
    const other = matches.find((m) => m.match.id !== id && playersOf(m).some((p) => dragged.includes(p)))!;
    await invoke("assign_table", { matchId: other.match.id, table: "4" });
    await expect($('[aria-label="Ergebnis Tisch 4 eintragen"]')).toBeExisting();
    await expectNothingDropped();
  });
});
