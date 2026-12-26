import { goTo, invoke, openMatches } from "../helpers.ts";

/** The images of the Handbuch; apps/site/scripts/handbuch-pdf.sh crops them out of these. */
const shot = async (name: string) => {
  // Without the scroll bar, which looks different on every system.
  await browser.execute(() => (document.documentElement.style.scrollbarWidth = "none"));
  await browser.pause(500);
  await browser.saveScreenshot(`/results/screen-${name}.png`);
};

const clubs = ["TTC Musterstadt", "SV Musterdorf", "TTV Beispielstadt", "TSG Musterhausen", "SV Beispieldorf"];
const click = (label: string) => $(`button=${label}`).click();

describe("Handbuch", () => {
  let division = 0;

  before(async () => {
    const tournament = await invoke<Record<string, unknown>>("get_tournament");
    await invoke("create_or_update_tournament", {
      tournament: { ...tournament, name: "Stadtmeisterschaft", place: "Musterstadt", table_number: 10 },
    });
    await browser.execute(() => localStorage.setItem("theme", "light"));
    await browser.refresh();
  });
  after(() => browser.execute(() => localStorage.removeItem("theme")));

  it("shows settings, players, groups and the hall", async () => {
    await goTo("/settings");
    await expect($("h1=Einstellungen")).toBeDisplayed();
    await shot("settings");

    await invoke("create_division", {
      division: {
        name: "Herren",
        division_type: "single",
        win_sets: 3,
        date: "2026-12-20T09:00:00.000Z",
        play_out_all_ko_places: true,
      },
    });
    [{ id: division }] = await invoke<{ id: number }[]>("get_divisions");
    for (let i = 0; i < 10; i++) {
      const player = {
        first_name: "Max",
        last_name: `Mustermann ${i + 1}`,
        club: clubs[i % 5],
        birth_year: 1984 + i,
        ttr: 1720 - 35 * i,
      };
      await invoke("save_player", { id: null, player: { ...player, gender: "men" }, divisionIds: [division] });
    }
    await goTo("/players");
    await expect($("td=Mustermann 1")).toBeDisplayed();
    await shot("players");

    await invoke("setup_groups", { divisionId: division, groupCount: 2, qualifyingPlaces: 3 });
    await invoke("draw_groups", { divisionId: division });
    for (const { match } of (await openMatches(division)).filter((_, i) => i % 2))
      await invoke("enter_result", { matchId: match.id, input: match.id % 3 ? "7 -9 8 5" : "-8 -6 9 -7" });
    await goTo(`/divisions/${division}/groups`);
    await expect($("h3=Gruppe B")).toBeDisplayed();
    await shot("groups");

    await goTo("/hall");
    await click("Freie Tische füllen");
    await $('[aria-label="Ergebnis Tisch 1 eintragen"]').waitForClickable();
    // The message about the calls would cover part of the hall.
    await expect($$("[data-sonner-toast]")).toBeElementsArrayOfSize(0);
    await shot("hall");
    await $('[aria-label="Ergebnis Tisch 1 eintragen"]').click();
    await expect($("#result-input")).toBeFocused();
    await $("#result-input").setValue("7 -9 8 5");
    await shot("dialog-open");
    await browser.keys("Escape");
  });

  it("shows the KO bracket and how it is edited", async () => {
    for (const { match } of await openMatches(division))
      await invoke("enter_result", { matchId: match.id, input: "7 -9 8 5" });
    await invoke("draw_ko", { divisionId: division, mode: "seeded" });
    const ready = async () => (await openMatches(division)).filter((m) => m.player1 && m.player2);
    await invoke("assign_table", { matchId: (await ready())[0].match.id, table: "1" });
    await goTo(`/divisions/${division}/ko`);
    await click("Bearbeiten");
    await expect($$('[data-testid^="ko-slot"]')).toBeElementsArrayOfSize(8);
    await shot("ko-edit");
    await click("Bearbeiten");

    for (let left = await ready(); left.length > 0; left = await ready())
      await invoke("enter_result", {
        matchId: left[0].match.id,
        input: left[0].match.id % 2 ? "6 8 -9 7" : "9 -7 5 11",
      });
    await expect($("h3=Spiel um Platz 5")).toBeDisplayed();
    await shot("ko");
  });
});
