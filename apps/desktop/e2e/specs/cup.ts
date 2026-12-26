import { goTo, invoke, openMatches, play, seedDivisionWithPlayers } from "../helpers.ts";

type CupState = { round: number; round_open: boolean; standings: { standing: { wins: number } }[] };

describe("Cup-System", () => {
  it("draws six rounds, one after the other, and ranks by wins and Buchholz", async () => {
    const divisionId = await seedDivisionWithPlayers("Cup U13", 9, { settings: { system: "cup" } });
    await goTo(`/divisions/${divisionId}/cup`);
    await expect($("a=Gruppen")).not.toBeExisting();
    await expect($('[role="note"]')).not.toBeExisting();

    await $("button=Runde 1 auslosen").click();
    const round1 = $('[aria-label="Runde 1"]');
    await expect(round1.$$("button")).toBeElementsArrayOfSize(4);
    await expect(round1.$("div*=Freilos")).toBeDisplayed();
    await expect($("button=Runde 2 auslosen")).toBeDisabled();

    await expect($("button=Runde 1 zurücknehmen")).toBeEnabled();

    await play(4);
    await goTo(`/divisions/${divisionId}/cup`);
    await expect($("button=Runde 1 zurücknehmen")).toBeDisabled();
    await expect($$('[aria-label="Cup-Tabelle"] tbody tr')).toBeElementsArrayOfSize(9);
    await expect($('[aria-label="Cup-Tabelle"] tbody tr:first-child td:nth-child(3)')).toHaveText("1");
    await $("button=Runde 2 auslosen").click();
    await expect($('[aria-label="Runde 2"]').$$("button")).toBeElementsArrayOfSize(4);

    for (let round = 2; round <= 6; round++) {
      for (const m of await openMatches(divisionId)) {
        await invoke("enter_result", { matchId: m.match.id, input: "5 5 5" });
      }
      if (round < 6) await invoke("draw_cup_round", { divisionId });
    }
    await expect($("button=Alle Runden gespielt")).toBeDisabled();
    const cup = await invoke<CupState>("get_cup_state", { divisionId });
    expect(cup.round).toBe(6);
    expect(cup.standings.reduce((sum, row) => sum + row.standing.wins, 0)).toBe(6 * 5);

    await goTo(`/display?divisions=${divisionId}`);
    await expect($$('[aria-label="Cup-Tabelle"] tbody tr')).toBeElementsArrayOfSize(9);
    await expect($("p=Runde 6 von 6")).toBeDisplayed();
    await goTo(`/print/${divisionId}`);
    await expect($("h2=Cup nach Runde 6 von 6")).toBeDisplayed();
    await expect($$('[aria-label="Cup-Tabelle"] tbody tr')).toBeElementsArrayOfSize(9);
    await goTo(`/certificates/${divisionId}`);
    await expect($$('[aria-label="Urkunde"]')).toBeElementsArrayOfSize(4);
  });

  it("plays 5-8 players as one group instead", async () => {
    const divisionId = await seedDivisionWithPlayers("Cup klein", 6, { settings: { system: "cup" } });
    await goTo(`/divisions/${divisionId}/cup`);
    await $("button*=Als Gruppe spielen").click();
    await expect(browser).toHaveUrl(expect.stringContaining(`/divisions/${divisionId}/groups`));
    await expect($('[data-testid="group-A"]')).toHaveText(expect.stringContaining("6 Spieler"));
    expect(await openMatches(divisionId)).toHaveLength(15);
  });
});
