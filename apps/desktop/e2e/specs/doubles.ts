import { goTo, invoke, openMatches, play, seedDivisionWithPlayers } from "../helpers.ts";

/** The innermost element whose text contains `t`. */
const text = (t: string) =>
  $(`//*[contains(normalize-space(.), "${t}") and not(*[contains(normalize-space(.), "${t}")])]`);
const partnerButton = (name: string) => $(`//tr[td[contains(., "${name}")]]//button[contains(., "Partner wählen")]`);

describe("doubles", () => {
  let divisionId: number;
  let ids: number[];

  before(async () => {
    divisionId = await seedDivisionWithPlayers("Herren-Doppel", 8, { type: "double" });
    const participants = await invoke<{ player: { id: number; last_name: string } }[]>("get_participants", {
      divisionId,
    });
    ids = participants.toSorted((a, b) => a.player.last_name.localeCompare(b.player.last_name)).map((p) => p.player.id);
  });

  it("pairs two players on the participants page", async () => {
    await goTo(`/divisions/${divisionId}/players`);
    await expect(text("8 ohne Partner")).toBeDisplayed();
    await partnerButton("Nr1, Spieler").click();
    await $('[role="menuitem"]*=Nr2, Spieler').click();
    await expect(text("Nr1, Spieler / Nr2, Spieler")).toBeDisplayed();
    await expect(text("6 ohne Partner")).toBeDisplayed();
  });

  it("splits a pair again", async () => {
    await $("button=Trennen").click();
    await expect(text("8 ohne Partner")).toBeDisplayed();
    await partnerButton("Nr1, Spieler").click();
    await $('[role="menuitem"]*=Nr2, Spieler').click();
    await expect(text("6 ohne Partner")).toBeDisplayed();
  });

  it("refuses to draw while players have no partner", async () => {
    await invoke("pair_players", { divisionId, playerId: ids[2], partnerId: ids[3] });
    await invoke("pair_players", { divisionId, playerId: ids[4], partnerId: ids[5] });
    await invoke("setup_groups", { divisionId, groupCount: 2, qualifyingPlaces: 2 });
    await goTo(`/divisions/${divisionId}/groups`);
    await $("button*=Auslosen").click();
    await expect(text("2 Spieler haben noch keinen Partner")).toBeDisplayed();
  });

  it("draws pairs into groups and plays them through the KO final", async () => {
    await invoke("pair_players", { divisionId, playerId: ids[6], partnerId: ids[7] });
    await $("button*=Auslosen").click();
    await expect($('[data-testid="group-A"]')).toHaveText(expect.stringContaining("2 Spieler"));
    await expect($('[data-testid="group-B"]')).toHaveText(expect.stringContaining("2 Spieler"));
    // WebKit's getText skips truncated names, textContent does not.
    expect(await browser.execute(() => document.body.textContent)).toContain("Nr1 / Nr2");
    expect(await openMatches(divisionId)).toHaveLength(2);

    await play(2);
    await goTo(`/divisions/${divisionId}/ko`);
    await $("button=KO auslosen (gesetzt)").click();
    await expect($("h3=Finale")).toBeDisplayed();
    await play(3);
    type KoMatch = {
      match: { done: boolean; parent_match_id: number | null };
      partner1: object | null;
      partner2: object | null;
    };
    const final = (await invoke<KoMatch[]>("get_ko_matches_by_division_id", { divisionId })).find(
      (m) => m.match.parent_match_id === null,
    )!;
    expect(final.match.done).toBe(true);

    // Places 1, 2, 3, 3, two players each.
    await goTo(`/certificates/${divisionId}`);
    await expect($$('[aria-label="Urkunde"]')).toBeElementsArrayOfSize(8);
    await expect($$("p=1. Platz")).toBeElementsArrayOfSize(2);

    // The overview flags the finished class until its certificates are printed.
    await goTo("/");
    await expect($("span=Urkunden fehlen")).toBeDisplayed();
    await goTo(`/certificates/${divisionId}`);
    await browser.execute(() => {
      window.print = () => {};
    });
    await $("button=Drucken").click();
    await goTo("/");
    await expect($("span=Urkunden fehlen")).not.toBeExisting();
    expect(final.partner1).not.toBeNull();
    expect(final.partner2).not.toBeNull();
  });
});

describe("mixed", () => {
  it("only offers partners of the other gender", async () => {
    const divisionId = await seedDivisionWithPlayers("Mixed", 4, {
      type: "mixed",
      gender: (i) => (i % 2 ? "men" : "woman"),
    });
    await goTo(`/divisions/${divisionId}/players`);
    await partnerButton("Nr1, Spieler").click();
    await expect($$('[role="menuitem"]')).toBeElementsArrayOfSize(2);
    await expect($('[role="menuitem"]*=Nr3, Spieler')).not.toBeExisting();
    await browser.keys("Escape");
  });
});
