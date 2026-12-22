import { goTo, invoke, openMatches } from "../helpers.ts";

async function addPlayer(last: string, club: string) {
  await invoke("save_player", {
    id: null,
    player: { first_name: "Spieler", last_name: last, club, birth_year: 1990, ttr: 1500, gender: "men" },
    divisionIds: [],
  });
}

describe("team tournaments", () => {
  let divisionId: number;

  it("sets up teams of a team class", async () => {
    await invoke("create_division", {
      division: {
        name: "Mannschaft",
        division_type: "team",
        team_system: "corbillon",
        system: "groups",
        win_sets: 3,
        date: new Date().toISOString(),
      },
    });
    divisionId = (await invoke<{ id: number; name: string }[]>("get_divisions")).find(
      (d) => d.name === "Mannschaft",
    )!.id;
    for (const [last, club] of [
      ["Nord1", "TTC Nord"],
      ["Nord2", "TTC Nord"],
      ["Sued1", "TSV Süd"],
      ["Sued2", "TSV Süd"],
    ]) {
      await addPlayer(last, club);
    }

    await goTo(`/divisions/${divisionId}/players`);
    await $("button=Neue Mannschaft").click();
    for (const name of ["Nord1", "Nord2"]) {
      await $('input[aria-label="Spieler suchen"]').setValue(name);
      await $(`button*=${name}, Spieler`).click();
    }
    await expect($("#team-name")).toHaveValue("TTC Nord 1");
    await $("button=Mannschaft anlegen").click();
    await expect($("td=TTC Nord 1")).toBeDisplayed();
    await expect($("td=Nord1, Nord2")).toBeDisplayed();

    const players = await invoke<{ id: number; last_name: string }[]>("get_players");
    const ids = ["Sued1", "Sued2"].map((n) => players.find((p) => p.last_name === n)!.id);
    await invoke("save_team", { divisionId, id: null, name: "TSV Süd 1", club: "TSV Süd", playerIds: ids });
    await expect($("td=TSV Süd 1")).toBeDisplayed();
  });

  it("plays a team match game by game in the Spielbericht", async () => {
    await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 1 });
    await invoke("draw_groups", { divisionId });
    const [match] = await openMatches(divisionId);
    await goTo(`/divisions/${divisionId}/matches?match=${match.match.id}`);
    await expect($("h2=Spielbericht")).toBeDisplayed();
    await expect($('input[aria-label="Ergebnis Spiel 1"]')).toBeDisabled();

    // Saving re-renders the report, so look the buttons up again each time.
    await browser.waitUntil(
      async () => {
        const buttons = await $$("button=Aufstellung speichern");
        if (buttons.length === 0) return true;
        await buttons[0].click().catch(() => undefined);
        return false;
      },
      { timeoutMsg: "the lineups were never saved" },
    );

    for (const n of [1, 2, 3]) {
      const field = $(`input[aria-label="Ergebnis Spiel ${n}"]`);
      await expect(field).toBeEnabled();
      await field.setValue("5 5 5");
      await browser.keys("Enter");
      await expect($('[aria-label="Spielstand"]')).toHaveText(expect.stringContaining(`${n} : 0`));
    }
    await expect($('[aria-label="Spielstand"]')).toHaveText(expect.stringContaining("gewinnt"));
    await expect($('input[aria-label="Ergebnis Spiel 4"]')).toBeDisabled();
    expect(await openMatches(divisionId)).toHaveLength(0);

    await browser.keys("Escape");
    await goTo(`/divisions/${divisionId}/groups`);
    const table = $('[data-testid="group-A"]');
    await expect(table.$("th=Mannschaft")).toBeDisplayed();
    await expect(table.$("td=2:0")).toBeDisplayed();
    await expect(table.$("td=3:0")).toBeDisplayed();
  });

  it("prints the Spielbericht with lineups and every game", async () => {
    const [match] = await invoke<{ match: { id: number } }[]>("get_matches_by_division_id_done", { divisionId });
    await goTo(`/team-report/${match.match.id}`);
    await expect($("h1=Spielbericht")).toBeDisplayed();
    await expect($("p*=Endstand: 3 : 0")).toBeDisplayed();
    await expect($$("tbody tr")).toBeElementsArrayOfSize(5);
  });
});
