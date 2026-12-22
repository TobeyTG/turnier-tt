import { goTo, invoke, seedDivisionWithPlayers } from "../helpers.ts";

describe("Zeitplan", () => {
  it("plans matches by time and table, completes a row, and the hall follows it", async () => {
    const divisionId = await seedDivisionWithPlayers("Zeitplan Herren", 6, { settings: { match_minutes: 15 } });
    await invoke("setup_groups", { divisionId, groupCount: 2, qualifyingPlaces: 2 });
    await invoke("draw_groups", { divisionId });

    await goTo("/schedule");
    await expect($('[aria-label="Spielklassen im Zeitplan"]').$("tr*=Zeitplan Herren")).toHaveText(
      expect.stringContaining("mit geschätztem KO"),
    );
    await expect($("h2=Nicht eingeplant (6)")).toBeDisplayed();

    await $("button=Uhrzeit hinzufügen").click();
    await $("button=Hinzufügen").click();
    const row = $('[data-testid^="row-"]');
    const time = (await row.getAttribute("data-testid")).replace("row-", "");
    await $(`[aria-label="Tisch 1 um ${time}"]`).click();
    await $$('[data-testid^="pick-"]')[0].click();
    await expect(row.$$('[data-testid^="plan-"]')).toBeElementsArrayOfSize(1);

    // MKTT's "Runde vervollständigen": the other group's match joins; the same players do not.
    await row.$('[data-testid^="plan-"]').click({ button: "right" });
    await $('[role="menuitem"]=Zeile ab hier vervollständigen').click();
    await expect(row.$$('[data-testid^="plan-"]')).toBeElementsArrayOfSize(2);

    await $("button=Vorschlag übernehmen").click();
    await expect($("h2=Nicht eingeplant (0)")).toBeDisplayed();

    await goTo("/hall");
    await expect($$('[title="Laut Zeitplan"]')).toBeElementsArrayOfSize({ gte: 1 });
    const first = await $$('[data-testid^="match-"]')[0].getAttribute("data-testid");
    await $("button=Freie Tische füllen").click();
    await expect($(`[data-testid="${first}"]`)).not.toBeExisting();
    await expect($('[aria-label="Ergebnis Tisch 1 eintragen"]')).toBeExisting();
  });
});
