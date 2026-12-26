import { byLabel, goTo, invoke, seedDivisionWithPlayers } from "../helpers.ts";

// The settings under „Ansagen“ are missing here: WebKitGTK in the test container has no speech output.
describe("announcements", () => {
  it("saves how a name is pronounced", async () => {
    await seedDivisionWithPlayers("Aussprache", 1);
    await goTo("/players");
    await $("td=Nr1").click();
    await (await byLabel("Aussprache (optional)")).setValue("Nummer Eins");
    await $("button=Speichern").click();
    await expect($("div*=Spieler wurde aktualisiert")).toBeDisplayed();
    const [player] = await invoke<{ pronunciation: string | null }[]>("get_players");
    expect(player.pronunciation).toBe("Nummer Eins");
  });
});
