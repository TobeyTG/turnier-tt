import { byLabel, goTo, invoke } from "../helpers.ts";

describe("player list", () => {
  it("fills the new player from the imported nuLiga list", async () => {
    await invoke("import_roster", {
      rows: [
        { first_name: "Lina", last_name: "Köhler", club: "TTC Süd", birth_year: 2012, ttr: 980, gender: "woman" },
        { first_name: "Ben", last_name: "Arndt", club: "SV Nord", birth_year: 2011, ttr: 1040, gender: "men" },
      ],
    });
    await goTo("/players");
    await $("button*=Neuer Spieler").click();
    await expect($("p*=2 Spieler")).toBeDisplayed();
    await (await byLabel("Aus der Spielerliste")).setValue("süd");
    await $('[role="option"]*=Köhler, Lina').click();
    await expect(await byLabel("Nachname")).toHaveValue("Köhler");
    await expect(await byLabel("Verein")).toHaveValue("TTC Süd");
    await expect(await byLabel("TTR")).toHaveValue("980");
    await $("button=Spieler anlegen").click();
    await expect($("td=Köhler")).toBeDisplayed();
  });
});
