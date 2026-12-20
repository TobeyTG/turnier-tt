import { byLabel, goTo } from "../helpers.ts";

describe("forms", () => {
  it("explains what is missing before it creates anything", async () => {
    await $("a*=Spielklasse erstellen").click();
    await $("button=Spielklasse erstellen").click();
    await expect($("div=Bitte einen Namen eingeben")).toBeDisplayed();
    await (await byLabel("TTR bis")).setValue("100");
    await (await byLabel("TTR von")).setValue("500");
    await (await byLabel("Name")).setValue("Herren A");
    await $("button=Spielklasse erstellen").click();
    await expect($("div=Muss mindestens „TTR von“ sein")).toBeDisplayed();
    await expect($("div=Bitte einen Namen eingeben")).not.toBeExisting();
  });

  it("picks the date from the calendar", async () => {
    await (await byLabel("Datum")).click();
    await $('[role="grid"]').$("button=15").click();
    await expect(await byLabel("Datum")).toHaveText(expect.stringContaining("15."));
  });

  it("creates a division", async () => {
    await (await byLabel("TTR bis")).setValue("9999");
    await $("button=Spielklasse erstellen").click();
    await expect($("div*=Spielklasse wurde erstellt")).toBeDisplayed();
    await expect($("td*=Herren A")).toBeDisplayed();
  });

  it("creates a player in that division", async () => {
    await goTo("/players");
    await $("button*=Neuer Spieler").click();
    await (await byLabel("Vorname")).setValue("Timo");
    await (await byLabel("Nachname")).setValue("Boll");
    await (await byLabel("Verein")).setValue("TTC Nord");
    await (await byLabel("TTR")).setValue("2400");
    await $("label=Herren A").click();
    await $("button=Spieler anlegen").click();
    await expect($("div*=Spieler wurde erstellt")).toBeDisplayed();
    await expect($("td=Boll")).toBeDisplayed();
    await expect($('[role="dialog"]')).not.toBeExisting();
  });

  it("offers clubs that are already in the database, or creates a new one", async () => {
    await $("button*=Neuer Spieler").click();
    await (await byLabel("Vorname")).setValue("Dimitrij");
    await (await byLabel("Nachname")).setValue("Ovtcharov");
    await (await byLabel("Verein")).setValue("nord");
    await $('[role="option"]=TTC Nord').click();
    await expect(await byLabel("Verein")).toHaveValue("TTC Nord");
    await (await byLabel("Verein")).setValue("TTF Ochsenhausen");
    await $('[role="option"]*=„TTF Ochsenhausen“ neu anlegen').click();
    await expect(await byLabel("Verein")).toHaveValue("TTF Ochsenhausen");
    await $("button=Spieler anlegen").click();
    await expect($("td=TTF Ochsenhausen")).toBeDisplayed();
    await expect($('[role="dialog"]')).not.toBeExisting();
  });

  it("lists the player as a participant of the division", async () => {
    await $('[data-sidebar="menu-sub-button"]*=Herren A').click();
    await $("a=Teilnehmer").click();
    await expect($("td*=Boll, Timo")).toBeDisplayed();
  });
});
