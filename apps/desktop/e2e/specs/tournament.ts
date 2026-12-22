import { byLabel, goTo, invoke, openMatches, play, seedDivisionWithPlayers, type MatchDetails } from "../helpers.ts";

describe("a tournament from group draw to KO final", () => {
  let divisionId: number;

  before(async () => {
    divisionId = await seedDivisionWithPlayers("Herren", 6);
  });

  it("draws two groups of three", async () => {
    await goTo(`/divisions/${divisionId}/groups`);
    await (await byLabel("Gruppen")).setValue("2");
    await $("button=Gruppen erstellen").click();
    await $("button*=Auslosen").click();
    await expect($('[data-testid="group-A"]')).toHaveText(expect.stringContaining("3 Spieler"));
    await expect($('[data-testid="group-B"]')).toHaveText(expect.stringContaining("3 Spieler"));
    await expect($("h3=Ohne Gruppe")).not.toBeExisting();
    expect(await openMatches(divisionId)).toHaveLength(6);
  });

  it("plays the group stage in the hall", async () => {
    await play(6);
    expect(await openMatches(divisionId)).toHaveLength(0);
  });

  it("finds a result by both players", async () => {
    type Finished = { match: { id: number }; player1: { last_name: string }; player2: { last_name: string } };
    const [first] = await invoke<Finished[]>("get_all_matches_done", {});
    await goTo("/results");
    await $('input[placeholder^="Spieler"]').setValue(
      `${first.player2.last_name.toLowerCase()} ${first.player1.last_name}`,
    );
    await expect($$("tbody tr")).toBeElementsArrayOfSize(1);
    await expect($("tbody tr")).toHaveText(expect.stringContaining(first.player1.last_name));
  });

  it("draws the KO bracket from the group results", async () => {
    await goTo(`/divisions/${divisionId}/ko`);
    await expect($("span=A1")).toBeDisplayed();
    await $("button=KO auslosen (gesetzt)").click();
    await expect($("h3=Finale")).toBeDisplayed();
    expect(await openMatches(divisionId)).toHaveLength(3);
  });

  it("plays the KO stage to a winner", async () => {
    await play(3);
    const final = (await invoke<MatchDetails[]>("get_ko_matches_by_division_id", { divisionId })).find(
      (m) => m.match.parent_match_id === null,
    )!;
    expect(final.match.done).toBe(true);
    expect(final.match.winner).not.toBeNull();
  });

  // Last: after a WebDriver right-click, WebKit no longer starts drags in the same session.
  it("offers player and table actions on right-click", async () => {
    await goTo(`/divisions/${divisionId}/groups`);
    await $$('[data-testid="group-A"] tbody td')[1].click({ button: "right" });
    await expect($('[role="menuitem"]=Aus Gruppe entfernen')).toBeDisplayed();
    await browser.keys("Escape");
    await goTo("/hall");
    await $('[aria-label="Tisch 2 frei"]').click({ button: "right" });
    await expect($('[role="menuitem"]=Tisch sperren')).toBeDisplayed();
    await browser.keys("Escape");
  });
});
