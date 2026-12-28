import { byLabel, choose, goTo, invoke, seedDivisionWithPlayers } from "../helpers.ts";

// WebKitGTK in the test container has no speech output, and the voice to download is too large for a test here.
describe("announcements", () => {
  it("offers a voice to download where the system has none, and keeps the settings", async () => {
    await goTo("/settings/announcements");
    await expect($("button=Bessere Stimme herunterladen")).toBeEnabled();
    await expect($("button=Probe hören")).toBeDisabled();
    await expect($('[aria-label="Stimme"]')).toBeDisabled();
    await expect($('[aria-label="Stimme"]')).toHaveElementProperty(
      "textContent",
      expect.stringContaining("Keine Stimme vorhanden"),
    );
    await choose($('[aria-label="Tempo"]'), "Schnell");
    await $("label=Zweimal ausrufen").click();

    await goTo("/hall");
    await expect($('[aria-label="Aufrufe ansagen"]')).not.toBeExisting();
    await goTo("/settings/announcements");
    await expect($('[aria-label="Tempo"]')).toHaveElementProperty("textContent", expect.stringContaining("Schnell"));
    await expect($("#announcement-twice")).toHaveElementProperty("checked", true);
  });

  it("saves how a name is pronounced", async () => {
    await seedDivisionWithPlayers("Aussprache", 1);
    await goTo("/players");
    await $("td=Nr1").click();
    await $("button=Aussprache anpassen").click();
    await (await byLabel("Aussprache (optional)")).setValue("Nummer Eins");
    await $("button=Speichern").click();
    await expect($("div*=Spieler wurde aktualisiert")).toBeDisplayed();
    const [player] = await invoke<{ pronunciation: string | null }[]>("get_players");
    expect(player.pronunciation).toBe("Nummer Eins");
  });
});
