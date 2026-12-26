import { expectText, goTo, invoke, openMatches, seedDivisionWithPlayers } from "../helpers.ts";

type Game = { match: { id: number; player1: number; player2: number } };

describe("player page", () => {
  let divisionId: number;
  let playerId: number;

  before(async () => {
    divisionId = await seedDivisionWithPlayers("Spielerseite", 3);
    await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 2 });
    await invoke("draw_groups", { divisionId });
    const participants = await invoke<{ player: { id: number } }[]>("get_participants", { divisionId });
    playerId = participants[0].player.id;
    const mine = ((await openMatches(divisionId)) as unknown as Game[]).filter(
      ({ match }) => match.player1 === playerId || match.player2 === playerId,
    );
    // Lost, whichever side the player is on: the score must read from theirs.
    const lost = mine[0].match.player1 === playerId ? "-5 -5 -5" : "5 5 5";
    await invoke("enter_result", { matchId: mine[0].match.id, input: lost });
    await invoke("assign_table", { matchId: mine[1].match.id, table: "7" });
  });

  it("shows the running match, results and the place in the group", async () => {
    await goTo(`/players/${playerId}`);
    await expect($('[data-testid="next-match"]')).toHaveText(expect.stringContaining("Spielt gerade an Tisch 7"));
    const results = $('[aria-label="Ergebnisse"]');
    await expectText(results, "0:3");
    await expectText(results, "Niederlage");
    await expect($('[aria-label="Spielklassen"]')).toHaveText(expect.stringContaining("Gruppe A · Platz"));
    await $("button=Bearbeiten").click();
    await expect($("h2=Spieler bearbeiten")).toBeDisplayed();
    await browser.keys("Escape");
    await expect($("h2=Spieler bearbeiten")).not.toBeExisting();
  });

  it("opens from the search", async () => {
    await goTo("/");
    await browser.keys(["Control", "k"]);
    await $('[role="dialog"] input').setValue("Nr2");
    await $('[role="option"]*=Nr2').click();
    await expect($("h1*=Nr2")).toBeDisplayed();
    // Its backdrop would take the next click.
    await expect($('[role="dialog"]')).not.toBeExisting();
  });

  it("shows in the group who played whom", async () => {
    await goTo(`/divisions/${divisionId}/groups`);
    await expect($("button=Neu auslosen")).toBeDisplayed();
    await $("button=Kreuztabelle").click();
    const matrix = $('[aria-label="Kreuztabelle Gruppe A"]');
    for (const text of ["0:3", "3:0", "Tisch 7", "offen"]) await expectText(matrix, text);
  });
});
