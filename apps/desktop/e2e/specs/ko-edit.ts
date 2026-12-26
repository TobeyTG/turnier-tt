import {
  dragByKeys,
  dragTo,
  expectText,
  goTo,
  invoke,
  openMatches,
  seedDivisionWithPlayers,
  textOf,
} from "../helpers.ts";

const at = (testId: string) => $(`[data-testid="${testId}"]`);
const slotName = (matchId: number, side: 1 | 2) => `ko-slot|${matchId}|player${side}`;
const playerIn = (testId: string) => $(`[data-testid="${testId}"] [role=button]`);
const pool = () => $$('[data-testid^="pool-"]');
const next = () => $$('[data-testid^="pool-"] [role=button]')[0];

describe("editing the KO bracket by hand", () => {
  it("swaps two players of the first round, and a player with a bye", async () => {
    const divisionId = await seedDivisionWithPlayers("Tausch", 7, { settings: { system: "ko" } });
    await invoke("draw_ko", { divisionId, mode: "seeded" });
    await goTo(`/divisions/${divisionId}/ko`);
    await expect($$('[data-testid^="ko-slot"]')).toBeElementsArrayOfSize(0);
    await $("button=Bearbeiten").click();
    await expect($$('[data-testid^="ko-slot"]')).toBeElementsArrayOfSize(8);

    const [a, b] = (await openMatches(divisionId)).filter((m) => m.player1 && m.player2) as any[];
    const [from, to] = [slotName(a.match.id, 1), slotName(b.match.id, 2)];
    await dragTo(playerIn(from), at(to));
    await expectText(at(to), a.player1.last_name);
    await expectText(at(from), b.player2.last_name);

    const slots = await $$('[data-testid^="ko-slot"]').map(async (s) => ({
      id: await s.getAttribute("data-testid"),
      text: await s.getProperty("textContent"),
    }));
    const bye = slots.find((s) => s.text === "Freilos")!.id!;
    await dragTo(playerIn(to), at(bye));
    await expectText(at(bye), a.player1.last_name);
    await expectText(at(to), "Freilos");
    expect(await invoke("get_ko_editing", { divisionId })).toMatchObject({ locked: [], setting: false });

    // By keyboard: the two of one match change sides.
    const other = slotName(a.match.id, 2);
    const [name, otherName] = [await textOf(at(from)), await textOf(at(other))];
    await dragByKeys(playerIn(from), "ArrowDown");
    await expectText(at(from), otherName);
    await expectText(at(other), name);

    // Grabbed at the right end of the row, the card still hangs on the pointer.
    const grabbed = playerIn(from);
    const { width } = await grabbed.getSize();
    const x = Math.floor(width / 2) - 3;
    await browser
      .action("pointer")
      .move({ origin: await grabbed, x })
      .down()
      // The first move only starts the drag, the card follows from the second one on.
      .move({ origin: await grabbed, x: x + 20, y: 5, duration: 100 })
      .move({ origin: await grabbed, x: x + 60, y: 5, duration: 100 })
      .perform(true);
    const [card, row] = await browser.execute(
      (id) =>
        [`[data-testid="drag-card"]`, `[data-testid="${id}"]`].map((q) =>
          document.querySelector(q)!.getBoundingClientRect().toJSON(),
        ),
      from,
    );
    const pointer = row.left + row.width / 2 + x + 60;
    expect(card.left).toBeLessThan(pointer);
    expect(card.right).toBeGreaterThan(pointer);
    await browser.action("pointer").up().perform();
    await expect(at("drag-card")).not.toBeExisting();

    // A running match is locked, the others are not.
    await invoke("assign_table", { matchId: a.match.id, table: "1" });
    await expect($(`[data-testid="edit-${a.match.id}"][title]`)).toBeExisting();
    await expect($(`[data-testid="edit-${b.match.id}"]:not([title])`)).toBeExisting();
    await $("button=Bearbeiten").click();
    await expect($$('[data-testid^="ko-slot"]')).toBeElementsArrayOfSize(0);
  });

  it("fills an empty bracket, and only then has matches to play", async () => {
    const divisionId = await seedDivisionWithPlayers("Lose", 3, { settings: { system: "ko" } });
    await goTo(`/divisions/${divisionId}/ko`);
    // The class of the test before has the same button.
    await expect($("h1=Lose")).toBeDisplayed();
    await $("button=Leeren Baum anlegen").click();
    await expect(pool()).toBeElementsArrayOfSize(3);
    const slots = (await $$('[data-testid^="ko-slot"]').map((s) => s.getAttribute("data-testid"))) as string[];
    expect(slots).toHaveLength(4);
    await dragTo(next(), at(slots[0]));
    await expect(pool()).toBeElementsArrayOfSize(2);
    await dragTo(next(), at(slots[1]));
    await expect(pool()).toBeElementsArrayOfSize(1);
    expect(await openMatches(divisionId)).toHaveLength(0);
    // Out again, back in, and the last one.
    await dragTo(playerIn(slots[0]), at("ko-pool"));
    await expect(pool()).toBeElementsArrayOfSize(2);
    await dragTo(next(), at(slots[0]));
    await expect(pool()).toBeElementsArrayOfSize(1);
    await dragTo(next(), at(slots[3]));
    await expect(at("ko-pool")).not.toBeExisting();
    expect((await openMatches(divisionId)).filter((m: any) => m.player1 && m.player2)).toHaveLength(1);
  });
});
