import { dragTo, goTo, invoke, openMatches, seedDivisionWithPlayers } from "../helpers.ts";

const rows = () => $$('[data-testid^="row-"]');
const planIn = (at: string) => $(`[data-testid="row-${at}"] [data-testid^="plan-"]`);
const idIn = (at: string) => planIn(at).getAttribute("data-testid");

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
    await expect(rows()).toBeElementsArrayOfSize(1);
    const time = (await rows()[0].getAttribute("data-testid")).replace("row-", "");
    const row = $(`[data-testid="row-${time}"]`);
    await $(`[aria-label="Tisch 1 um ${time}"]`).click();
    await $$('[data-testid^="pick-"]')[0].click();
    await expect(row.$$('[data-testid^="plan-"]')).toBeElementsArrayOfSize(1);

    // Dragged along its row, the match lands in the new cell, and the row stays.
    await dragTo(row.$('[data-testid^="plan-"]'), $(`[aria-label="Tisch 2 um ${time}"]`));
    await expect($(`[aria-label="Tisch 1 um ${time}"]`)).toBeExisting();
    await expect($(`[aria-label="Tisch 2 um ${time}"]`)).not.toBeExisting();
    await dragTo(row.$('[data-testid^="plan-"]'), $(`[aria-label="Tisch 1 um ${time}"]`));
    await expect($(`[aria-label="Tisch 2 um ${time}"]`)).toBeExisting();

    // A second row: its only match swaps with the first one, and taking it out leaves the row.
    await $("button=Uhrzeit hinzufügen").click();
    await $("button=Hinzufügen").click();
    await expect(rows()).toBeElementsArrayOfSize(2);
    const later = (await rows()[1].getAttribute("data-testid")).replace("row-", "");
    await $(`[aria-label="Tisch 1 um ${later}"]`).click();
    await $$('[data-testid^="pick-"]')[0].click();
    await expect(planIn(later)).toBeExisting();
    // While it closes, the list of matches still covers the grid.
    await expect($$('[data-testid^="pick-"]')).toBeElementsArrayOfSize(0);
    const [first1, second1] = [await idIn(time), await idIn(later)];
    await dragTo(planIn(later), planIn(time));
    await expect(planIn(time)).toHaveAttribute("data-testid", second1);
    await expect(planIn(later)).toHaveAttribute("data-testid", first1);
    await planIn(later).moveTo();
    await $(`[aria-label="Tisch 1 um ${later} leeren"]`).click();
    await expect(planIn(later)).not.toBeExisting();
    await expect(rows()).toBeElementsArrayOfSize(2);

    // The empty row is still there after leaving the page.
    await goTo("/players");
    await goTo("/schedule");
    await expect(rows()).toBeElementsArrayOfSize(2);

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

    // Emptying the plan leaves the running matches in it.
    const running = (await openMatches(divisionId)).filter((m) => m.match.table_name).length;
    await goTo("/schedule");
    await $("button=Zeitplan leeren").click();
    await $('[role="alertdialog"]').$("button=Leeren").click();
    await expect($(`h2=Nicht eingeplant (${6 - running})`)).toBeDisplayed();
    await expect($$('[data-testid^="row-"] [data-testid^="plan-"]')).toBeElementsArrayOfSize(running);
  });
});
