import { goTo, invoke, openMatches, play, seedDivisionWithPlayers } from "../helpers.ts";

describe("print", () => {
  it("lays out participants, group table with match plan and results for paper", async () => {
    const divisionId = await seedDivisionWithPlayers("Senioren B", 4);
    await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 2 });
    await invoke("draw_groups", { divisionId });
    await play(6);

    await goTo(`/print/${divisionId}`);
    await expect($("h1=Senioren B")).toBeDisplayed();
    await expect($("h2=Teilnehmer")).toBeDisplayed();
    await expect($('[data-testid="group-A"]')).toBeDisplayed();
    const plan = $('[aria-label="Spielplan Gruppe A"]');
    await expect(plan.$$("tr")).toBeElementsArrayOfSize(6);
    await expect(plan.$$("td=3:0")).toBeElementsArrayOfSize(6);
    await expect($("button=Drucken")).toBeDisplayed();
    await expect($("nav")).not.toBeExisting();
  });

  it("prints a group of ten or more on a landscape page", async () => {
    const divisionId = await seedDivisionWithPlayers("Herren A", 10);
    await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 2 });
    await invoke("draw_groups", { divisionId });

    await goTo(`/print/${divisionId}`);
    await expect($('section[data-landscape="true"]')).toExist();
  });

  it("prints the Zeitplan with every table in use, as wide as the page", async () => {
    const divisionId = await seedDivisionWithPlayers("Herren B", 10);
    await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 2 });
    await invoke("draw_groups", { divisionId });
    const matches = (await openMatches(divisionId)).slice(0, 10);
    await invoke("plan_matches", {
      slots: matches.map((m, index) => ({
        match_id: m.match.id,
        at: index === 9 ? "2030-01-06T11:30" : "2030-01-05T10:00",
        table: index + 1,
      })),
    });

    await browser.setWindowSize(1050, 800);
    await goTo("/schedule-print");
    await expect($$('[aria-label="Zeitplan"]')).toBeElementsArrayOfSize(2);
    await expect($$("span=Tisch 10")).toBeElementsArrayOfSize(2);
    // The second day only stands in the block that has a match on it.
    await expect($$('[aria-label="Zeitplan"] h2')).toBeElementsArrayOfSize(3);
    const printed = await browser.execute(() =>
      [...document.querySelectorAll('[aria-label="Zeitplan"]')].map((section) => section.textContent).join(" "),
    );
    expect(printed).toContain("10:00T1 · ");
    expect(printed).toContain("11:30T10 · ");
    for (const [index, m] of matches.entries()) {
      const cells = printed.split(`T${index + 1} · `);
      expect(cells).toHaveLength(2);
      const names = [m.player1!, m.player2!].map((p) => `${p.last_name}, ${p.first_name}`).join(" – ");
      expect(cells[1]!.split(/T\d+ · /)[0]).toContain(names);
    }
    expect(await browser.execute(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  });
});
