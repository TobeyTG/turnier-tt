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
    await browser.keys("Escape");
    await expect($('[role="dialog"]')).not.toBeExisting();
    await browser.keys(["Control", "k"]);
    await expect($('[role="dialog"]')).toHaveText(expect.stringContaining("Turnierhalle"));
    await browser.keys("Escape");
  });
});
