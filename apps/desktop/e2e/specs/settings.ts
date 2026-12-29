import { byLabel, goTo, invoke, openMatches, seedDivisionWithPlayers } from "../helpers.ts";

type Tournament = {
  uuid: string;
  name: string;
  place: string;
  table_number: number;
  sync_data: boolean;
  live_url: string;
};
const tournament = () => invoke<Tournament>("get_tournament");
const tab = (label: string) => $(`[role="tab"]=${label}`);

describe("settings", () => {
  it("saves a field when it is left, and only that one", async () => {
    await goTo("/settings");
    await (await byLabel("Name")).setValue("Vereinsmeisterschaft");
    // Meanwhile, another computer changes something else.
    await invoke("change_tournament", { uuid: (await tournament()).uuid, change: { place: "Musterstadt" } });
    await (await byLabel("Tische")).click();
    await expect($("span=Gespeichert")).toBeDisplayed();
    await expect(await byLabel("Ort")).toHaveValue("Musterstadt");
    expect(await tournament()).toMatchObject({ name: "Vereinsmeisterschaft", place: "Musterstadt" });
  });

  it("saves what was typed last when another page is opened", async () => {
    await (await byLabel("Tische")).setValue("7");
    await tab("Drucken").click();
    await expect($("h2=Zettelformat")).toBeDisplayed();
    expect((await tournament()).table_number).toBe(7);
  });

  it("asks before leaving with a field that cannot be saved", async () => {
    await tab("Turnier").click();
    await (await byLabel("Tische")).setValue("0");
    await tab("Daten").click();
    await expect($("h2=Änderung verwerfen?")).toBeDisplayed();
    await $("button=Zurück zum Feld").click();
    await expect(await byLabel("Tische")).toBeFocused();
    await expect(await byLabel("Tische")).toHaveValue("0");
    await expect($('[role="alertdialog"]')).not.toBeExisting();

    await tab("Daten").click();
    await $('[role="alertdialog"]').waitForStable();
    await $("button=Änderung verwerfen").click();
    await expect($("h2=Sicherung")).toBeDisplayed();
    await expect($('[role="alertdialog"]')).not.toBeExisting();
    expect((await tournament()).table_number).toBe(7);
  });

  it("says at the field why Turnier-TT refuses a number of tables", async () => {
    const divisionId = await seedDivisionWithPlayers("Tische", 2);
    await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 1 });
    await invoke("draw_groups", { divisionId });
    const [{ match }] = await openMatches(divisionId);
    await invoke("assign_table", { matchId: match.id, table: "7" });
    await tab("Turnier").click();
    await (await byLabel("Tische")).setValue("3");
    await browser.keys("Enter");
    await expect($('[role="alert"]*=An Tisch 7 läuft noch ein Spiel')).toBeDisplayed();
    expect((await tournament()).table_number).toBe(7);
    await (await byLabel("Tische")).setValue("8");
    await browser.keys("Enter");
    await expect($("span=Gespeichert")).toBeDisplayed();
    await expect($('[role="alert"]')).not.toBeExisting();
    await invoke("assign_table", { matchId: match.id, table: null });
  });

  it("goes live only after asking, and never with an address that is wrong", async () => {
    await tab("Live").click();
    await $("button=Eigener Server").click();
    await (await byLabel("Adresse")).setValue("kein-server");
    await $("button=Live-Übertragung starten").click();
    await expect($('[role="alert"]*=Eine Adresse wie')).toBeDisplayed();
    await expect($("h2=Live-Übertragung starten?")).not.toBeExisting();
    await $("button=Eigener Server").click();
    await tab("Daten").click();
    await expect($("h2=Änderung verwerfen?")).toBeDisplayed();
    await $('[role="alertdialog"]').waitForStable();
    await $("button=Zurück zum Feld").click();
    await expect(await byLabel("Adresse")).toBeFocused();
    await expect($('[role="alertdialog"]')).not.toBeExisting();

    await (await byLabel("Adresse")).setValue("http://127.0.0.1:4999");
    await $("button=Live-Übertragung starten").click();
    await expect($("h2=Live-Übertragung starten?")).toBeDisplayed();
    expect((await tournament()).sync_data).toBe(false);
    await $("button=Starten").click();
    await expect($("span=Live auf 127.0.0.1:4999")).toBeDisplayed();
  });

  it("shows everywhere that nothing gets through", async () => {
    await expect($("span=Live-Ergebnisse gestört")).toBeDisplayed();
    await expect($("p*=Der Live-Server ist nicht erreichbar")).toBeDisplayed();
    await browser.saveScreenshot("/results/settings-live-broken.png");

    await $("button=Live-Übertragung beenden").click();
    await $('[role="alertdialog"]').$("button=Beenden").click();
    await expect($("button=Live-Übertragung starten")).toBeDisplayed();
    await expect($("span=Live-Ergebnisse aus")).toBeDisplayed();
    expect(await tournament()).toMatchObject({ sync_data: false, live_url: "http://127.0.0.1:4999" });
  });

  it("forgets the own server only after asking", async () => {
    await $("button=Eigener Server").click();
    await expect($("button=Standard-Server verwenden")).not.toBeExisting();
    expect((await tournament()).live_url).toBe("http://127.0.0.1:4999");
    await $("button=Eigener Server").click();
    await $("button=Standard-Server verwenden").click();
    await $("button=Adresse und Schlüssel löschen").click();
    await expect($("span=turnier-tt-live.tobeytg.de")).toBeDisplayed();
    expect((await tournament()).live_url).toBe("");
  });

  it("is found by what is on a page", async () => {
    await $("button*=Suchen").click();
    await $('[role="dialog"] input').setValue("Sicherung");
    await browser.keys("Enter");
    await expect($("h2=Sicherung")).toBeDisplayed();
  });
});
