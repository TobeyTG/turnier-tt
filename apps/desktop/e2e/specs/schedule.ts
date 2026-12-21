import { goTo, invoke, seedDivisionWithPlayers } from "../helpers.ts";

describe("schedule", () => {
  it("estimates when each class finishes and shows the planned time in the hall", async () => {
    const divisionId = await seedDivisionWithPlayers("Zeitplan Herren", 6, { settings: { match_minutes: 15 } });
    await invoke("setup_groups", { divisionId, groupCount: 2, qualifyingPlaces: 2 });
    await invoke("draw_groups", { divisionId });

    await goTo("/schedule");
    const row = $('[aria-label="Spielklassen im Zeitplan"]').$("tr*=Zeitplan Herren");
    await expect(row).toHaveText(expect.stringContaining("mit geschätztem KO"));
    await expect($('[aria-label="Ablauf"]').$$("tbody tr")).toBeElementsArrayOfSize(6);

    await goTo("/hall");
    await expect($('[title="Geplant laut Zeitplan"]')).toBeExisting();
  });
});
