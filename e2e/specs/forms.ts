import { byLabel, goTo } from "../helpers.ts";

describe("forms", () => {
  it("creates a division", async () => {
    await $("a*=Spielklasse erstellen").click();
    await (await byLabel("Name")).setValue("Herren A");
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
  });

  it("lists the player as a participant of the division", async () => {
    await $('[data-sidebar="menu-sub-button"]*=Herren A').click();
    await $("a=Teilnehmer").click();
    await expect($("td*=Boll, Timo")).toBeDisplayed();
  });
});
