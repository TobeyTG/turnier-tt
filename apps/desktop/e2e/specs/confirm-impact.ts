import { choose, goTo, invoke, openMatches, seedDivisionWithPlayers } from "../helpers.ts";

type Match = { match: { id: number }; player1: { last_name: string }; player2: { last_name: string } };

const dialog = () => $('[role="alertdialog"]');

/** Three matches of a 3-player group: one played, one running at the table. */
async function groupWithResultAndRunningMatch(name: string, table: string) {
  const divisionId = await seedDivisionWithPlayers(name, 3);
  await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 2 });
  await invoke("draw_groups", { divisionId });
  const matches = await invoke<Match[]>("get_matches_by_division_id_not_done", { divisionId });
  const withNr1 = matches.filter((m) => [m.player1.last_name, m.player2.last_name].includes("Nr1"));
  await invoke("enter_result", { matchId: withNr1[0].match.id, input: "5 5 5" });
  await invoke("assign_table", { matchId: withNr1[1].match.id, table });
  return divisionId;
}

describe("asking before data is destroyed", () => {
  it("explains what switching to the Cup-System takes back, and does it only when confirmed", async () => {
    const divisionId = await groupWithResultAndRunningMatch("Umstellen", "1");
    await goTo(`/divisions/${divisionId}/settings`);
    await choose($('[aria-label="Spielsystem"]'), "Cup-System");
    await $("button=Änderungen speichern").click();
    await expect(dialog()).toHaveText(
      expect.stringContaining(
        "3 Spiele werden gelöscht: 1 Ergebnis geht verloren, 1 laufendes Spiel wird am Tisch abgebrochen.",
      ),
    );
    await dialog().$("button=Abbrechen").click();
    await expect(dialog()).not.toBeExisting();
    expect(await openMatches(divisionId)).toHaveLength(2);

    await $("button=Änderungen speichern").click();
    await dialog().$("button=Umstellen").click();
    await browser.waitUntil(async () => (await openMatches(divisionId)).length === 0, {
      timeoutMsg: "matches were not taken back",
    });
    await expect($("a=Cup")).toBeExisting();
  });

  it("warns that taking a player out of a group stops their running match", async () => {
    const divisionId = await groupWithResultAndRunningMatch("Herausnehmen", "2");
    await goTo(`/divisions/${divisionId}/groups`);
    await $('[aria-label="Nr1, Spieler Aktionen"]').click();
    await $('[role="menuitem"]=Aus Gruppe entfernen').click();
    await expect(dialog()).toHaveText(
      expect.stringContaining("2 Spiele werden gelöscht: 1 Ergebnis geht verloren, 1 laufendes Spiel"),
    );
    await dialog().$("button=Entfernen").click();
    await expect($('[data-testid="group-A"]')).toHaveText(expect.stringContaining("2 Spieler"));
  });

  it("deletes a class with a right click in the navigation, and leaves its page", async () => {
    const divisionId = await groupWithResultAndRunningMatch("Rechtsklick", "3");
    await goTo(`/divisions/${divisionId}/groups`);
    const entry = $('[data-sidebar="menu-sub"]').$("a*=Rechtsklick");
    await entry.click({ button: "right" });
    await $('[role="menuitem"]=Spielklasse löschen').click();
    await expect(dialog()).toHaveText(expect.stringContaining("3 Spiele werden gelöscht: 1 Ergebnis geht verloren"));
    await dialog().$("button=Endgültig löschen").click();
    await expect(entry).not.toBeExisting();
    await expect($("h1")).toHaveText("Spielklassen");
  });

  it("offers the same right click in the list of classes, e.g. to see only its matches in the hall", async () => {
    const divisionId = await seedDivisionWithPlayers("Listenklick", 3);
    await goTo("/divisions");
    await $("table").$("span=Listenklick").click({ button: "right" });
    await $('[role="menuitem"]=Spiele in der Halle zeigen').click();
    await expect($("h1")).toHaveText("Turnierhalle");
    await expect($('[aria-label="Spielklasse"]')).toHaveElementProperty("textContent", "Listenklick", {
      containing: true,
    });
    await expect(browser).toHaveUrl(expect.stringContaining(`division=${divisionId}`));
  });
});
