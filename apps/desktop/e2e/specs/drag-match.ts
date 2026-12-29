import { goTo, invoke, seedDivisionWithPlayers } from "../helpers.ts";

describe("dragging a match", () => {
  it("keeps the middle of the card under the grabbing hand, even when the list moves up", async () => {
    const divisionId = await seedDivisionWithPlayers("Ziehen", 4);
    await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 2 });
    await invoke("draw_groups", { divisionId });
    await goTo("/hall");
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
    await browser.action("pointer").up().perform();
    expect(card.cursor).toBe("grabbing");
    expect(Math.abs(card.x ?? Infinity)).toBeLessThan(2);
    expect(Math.abs(card.y ?? Infinity)).toBeLessThan(2);
  });
});
