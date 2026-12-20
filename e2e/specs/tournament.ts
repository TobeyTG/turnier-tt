import { choose, dragTo, goTo, invoke, seedDivisionWithPlayers } from "../helpers.ts";

type MatchDetails = { match: { id: number; done: boolean; winner: number | null; parent_match_id: number | null } };

async function openMatches(divisionId: number) {
  return (await invoke<MatchDetails[]>("get_matches_by_division_id_not_done", { divisionId })).filter(
    (m) => !m.match.done,
  );
}

/** Plays `count` matches through the UI: drag each to table 1, double-click it, type the score. */
async function play(count: number) {
  await goTo("/matches");
  await expect($('[data-testid="table-1"]')).toBeDisplayed();
  for (let i = 0; i < count; i++) {
    await browser.waitUntil(async () => (await $$('[data-testid^="match-"]').length) > 0, {
      timeoutMsg: `match ${i + 1} of ${count} never showed up`,
    });
    const row = $$('[data-testid^="match-"]')[0];
    const id = (await row.getAttribute("data-testid")).replace("match-", "");
    await dragTo(row, $('[data-testid="table-1"]'));
    await expect($('[data-testid="table-1"]')).toHaveText(expect.stringContaining("Nr"));
    await $('[data-testid="table-1"]').doubleClick();
    const input = $('[role="dialog"] input');
    await input.setValue("5 7 9");
    await browser.keys("Enter");
    await expect($('[role="dialog"]')).not.toBeDisplayed();
    await expect($(`[data-testid="match-${id}"]`)).not.toBeExisting();
  }
  await expect($$('[data-testid^="match-"]')).toBeElementsArrayOfSize(0);
}

describe("a tournament from group draw to KO final", () => {
  let divisionId: number;

  before(async () => {
    divisionId = await seedDivisionWithPlayers("Herren", 6);
  });

  it("draws two groups of three", async () => {
    await goTo("/groups");
    await choose($("span=Spielklasse").nextElement(), "Herren");
    await $("span=Annzahl der Gruppen").$("./following-sibling::input[1]").setValue("2");
    await $("button=Gruppen erstellen").click();
    await $("button=Auslosen").click();
    await expect($("span*=Gruppe: A")).toBeDisplayed();
    await expect($("span*=Gruppe: B")).toBeDisplayed();
    await expect($("div=Keine Spieler eingetragen")).toBeDisplayed();
    expect(await openMatches(divisionId)).toHaveLength(6);
  });

  it("plays the group stage through the match screen", async () => {
    await play(6);
    expect(await openMatches(divisionId)).toHaveLength(0);
  });

  it("draws the KO bracket from the group results", async () => {
    await goTo("/ko");
    await choose($("span=Spielklasse").nextElement(), "Herren");
    await expect($("span=A1")).toBeDisplayed();
    await $("button=KO auslosen (gesetzt)").click();
    await browser.waitUntil(async () => (await openMatches(divisionId)).length === 3, {
      timeoutMsg: "expected 2 semi-finals and a final",
    });
    await expect($("h3=Finale")).toBeDisplayed();
  });

  it("plays the KO stage to a winner", async () => {
    await play(3);
    const final = (await invoke<MatchDetails[]>("get_ko_matches_by_division_id", { divisionId })).find(
      (m) => m.match.parent_match_id === null,
    )!;
    expect(final.match.done).toBe(true);
    expect(final.match.winner).not.toBeNull();
  });
});
