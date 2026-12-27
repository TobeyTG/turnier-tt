import { goTo, seedDivisionWithPlayers } from "../helpers.ts";

describe("own views per computer", () => {
  it("hides pages from the sidebar", async () => {
    await goTo("/settings/computer");
    await expect($('[data-sidebar="sidebar"] a[href="/cash"]')).toBeDisplayed();
    await $("label=Kasse").click();
    await expect($('[data-sidebar="sidebar"] a[href="/cash"]')).not.toBeExisting();
    await $("label=Kasse").click();
    await expect($('[data-sidebar="sidebar"] a[href="/cash"]')).toBeDisplayed();
  });

  it("shows the table columns this computer wants", async () => {
    await seedDivisionWithPlayers("Spalten", 2);
    await goTo("/players");
    await expect($("th*=Verein")).toBeDisplayed();
    await $("button=Spalten").click();
    await $("div=Verein").click();
    await browser.keys("Escape");
    await expect($("th*=Verein")).not.toBeExisting();

    await goTo("/players");
    await expect($("th*=Verein")).not.toBeExisting();
    await $("button=Spalten").click();
    await $("div=Verein").click();
    await expect($("th*=Verein")).toBeDisplayed();
  });
});
