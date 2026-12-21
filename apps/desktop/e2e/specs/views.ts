import { goTo } from "../helpers.ts";

describe("own views per computer", () => {
  it("hides pages from the sidebar", async () => {
    await goTo("/settings");
    await expect($('[data-sidebar="sidebar"] a[href="/cash"]')).toBeDisplayed();
    await $("label=Kasse").click();
    await expect($('[data-sidebar="sidebar"] a[href="/cash"]')).not.toBeExisting();
    await $("label=Kasse").click();
    await expect($('[data-sidebar="sidebar"] a[href="/cash"]')).toBeDisplayed();
  });
});
