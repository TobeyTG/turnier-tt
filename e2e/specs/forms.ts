import { choose, goTo } from "../helpers.ts";

const field = (label: string) => $(`span=${label}`).parentElement().$("input");

describe("forms", () => {
  it("creates a division", async () => {
    await $("a=Spielklasse erstellen").click();
    await $("#name").setValue("Herren A");
    await $("button[type=submit]").click();
    await expect($("li*=Spielklasse wurde erstellt")).toBeDisplayed();
  });

  it("creates a player in that division", async () => {
    await goTo("/players");
    await field("Vorname").setValue("Timo");
    await field("Nachname").setValue("Boll");
    await field("Verein").setValue("TTC Nord");
    await field("TTR").setValue("2400");
    await $("span=Herren A").parentElement().$('[role="checkbox"]').click();
    await $("button=Spieler erstellen").click();
    await expect($("li*=Spieler wurde erstellt")).toBeDisplayed();
    await expect($("td=Boll")).toBeDisplayed();
  });

  it("counts the new player on the groups page", async () => {
    await goTo("/groups");
    await choose($("span=Spielklasse").nextElement(), "Herren A");
    await expect($("span=Anzahl Teilnehmer").nextElement()).toHaveText("1");
  });
});
