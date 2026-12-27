import { goTo, invoke, seedDivisionWithPlayers } from "../helpers.ts";

describe("next edition", () => {
  it("keeps the classes and clears players and matches", async () => {
    const own = await invoke<Record<string, unknown>>("get_tournament");
    await invoke("create_or_update_tournament", {
      tournament: { ...own, sync_data: true, live_url: "http://127.0.0.1:4999" },
    });
    const divisionId = await seedDivisionWithPlayers("Jedes Jahr", 4);
    await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 2 });
    await invoke("draw_groups", { divisionId });

    await goTo("/settings/data");
    await $("button=Nächstes Turnier vorbereiten").click();
    await $("button=Spieler und Spiele löschen").click();
    await expect($("div*=Bereit fürs nächste Turnier")).toBeDisplayed();

    expect(await invoke<unknown[]>("get_players")).toHaveLength(0);
    const divisions = await invoke<{ name: string }[]>("get_divisions");
    expect(divisions.map((d) => d.name)).toEqual(["Jedes Jahr"]);
    expect((await invoke<{ sync_data: boolean }>("get_tournament")).sync_data).toBe(false);
  });
});
