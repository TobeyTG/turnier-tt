import { goTo, invoke, openMatches, seedDivisionWithPlayers } from "../helpers.ts";

const dialog = () => $('[role="alertdialog"]');
const pick = (label: string) => $(`[role="menuitem"]=${label}`).click();

async function groupOfThree(name: string) {
  const divisionId = await seedDivisionWithPlayers(name, 3);
  await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 2 });
  await invoke("draw_groups", { divisionId });
  return divisionId;
}

describe("right click", () => {
  it("takes a player out of a class but keeps them in the tournament", async () => {
    const divisionId = await groupOfThree("Abmelden");
    await goTo(`/divisions/${divisionId}/players`);
    const row = $("//tr[td[contains(., 'Nr1')]]");
    await row.click({ button: "right" });
    await pick("Aus der Klasse abmelden");
    await expect(dialog()).toHaveText(expect.stringContaining("2 Spiele werden gelöscht"));
    await dialog().$("button=Abmelden").click();
    await expect(row).not.toBeExisting();
    expect(await openMatches(divisionId)).toHaveLength(1);
    await goTo("/players");
    await expect($("td*=Nr1")).toBeExisting();
  });

  it("deletes a player in the player list", async () => {
    await invoke("save_player", {
      id: null,
      player: { first_name: "Weg", last_name: "Löschmich", club: null, birth_year: 1990, ttr: 1500, gender: "men" },
      divisionIds: [],
    });
    await goTo("/players");
    const row = $("//tr[td[contains(., 'Löschmich')]]");
    await row.click({ button: "right" });
    await pick("Spieler löschen");
    await dialog().$("button=Löschen").click();
    await expect(row).not.toBeExisting();
  });

  it("calls a match from the queue to the next free table", async () => {
    const divisionId = await groupOfThree("Aufrufen");
    const [first] = await openMatches(divisionId);
    await goTo(`/hall?division=${divisionId}`);
    await $(`[data-testid="match-${first.match.id}"]`).click({ button: "right" });
    await $('[role="menuitem"]*=aufrufen').click();
    await expect($(`[data-testid="match-${first.match.id}"]`)).not.toBeExisting();
  });
});
