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

    // Someone who is not in the list: Tab leads on into the form.
    await (await byLabel("Aus der Spielerliste")).setValue("zzz");
    await expect($("div=Nichts gefunden")).toBeDisplayed();
    await browser.keys("Tab");
    await expect(await byLabel("Vorname")).toBeFocused();

    await (await byLabel("Aus der Spielerliste")).setValue("nord");
    await $('[role="option"]*=Arndt, Ben').click();
    await expect(await byLabel("Nachname")).toHaveValue("Arndt");

    await $('[aria-label="Suche leeren"]').click();
    await expect(await byLabel("Aus der Spielerliste")).toHaveValue("");
    await expect(await byLabel("Aus der Spielerliste")).toBeFocused();

    // Closing the list must not bring the picked name back.
    await browser.keys("TTC");
    await expect($('[role="option"]*=Köhler, Lina')).toBeDisplayed();
    await browser.keys("Escape");
    await expect(await byLabel("Aus der Spielerliste")).toHaveValue("");
    await browser.keys("TTC");
    await $('[role="option"]*=Köhler, Lina').click();
    await expect(await byLabel("Nachname")).toHaveValue("Köhler");
    await expect(await byLabel("Verein")).toHaveValue("TTC Süd");
    await expect(await byLabel("TTR")).toHaveValue("980");
    await $("button=Spieler anlegen").click();
    await expect($("td=Köhler")).toBeDisplayed();
  });
});
