describe("app start", () => {
  it("greets an empty tournament with the first step", async () => {
    await expect($("h1=Willkommen bei Turnier-TT")).toBeDisplayed();
    await expect($("a*=Turnier benennen")).toBeDisplayed();
  });

  it("has the sidebar sections", async () => {
    for (const section of ["Übersicht", "Turnierhalle", "Spieler", "Spielklassen", "Ergebnisse", "Einstellungen"]) {
      await expect($('[data-slot="sidebar-inner"]').$(`span=${section}`)).toBeExisting();
    }
  });

  it("opens the command menu", async () => {
    await $("button*=Suchen").click();
    await expect($('[role="dialog"]')).toHaveText(expect.stringContaining("Turnierhalle"));
    const input = $('[data-slot="command-input"]');
    await expect(input).toBeFocused();
    await browser.keys("gibtesnicht");
    await expect($('[role="dialog"]')).toHaveText(expect.stringContaining("Nichts gefunden"));
    await $('[aria-label="Suche leeren"]').click();
    await expect(input).toBeFocused();
    await expect($('[role="dialog"]')).toHaveText(expect.stringContaining("Turnierhalle"));

    // Enter on the button clears too, and does not open the highlighted page.
    await browser.keys("halle");
    await browser.keys("Tab");
    await expect($('[aria-label="Suche leeren"]')).toBeFocused();
    await browser.keys("Enter");
    await expect(input).toHaveValue("");
    await expect(input).toBeFocused();

    await browser.keys("halle");
    await browser.keys("Escape");
    await expect($('[role="dialog"]')).not.toBeExisting();
    await browser.keys(["Control", "k"]);
    await expect(input).toHaveValue("");
    await expect($('[role="dialog"]')).toHaveText(expect.stringContaining("Turnierhalle"));
    await browser.keys("Escape");
  });
});
