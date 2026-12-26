import { goTo } from "../helpers.ts";

describe("without a network", () => {
  it("still saves and shows the change", async () => {
    await goTo("/hall");
    await $('[aria-label="Tisch 1 frei"]').waitForDisplayed();
    // What the webview reports when the Wi-Fi of the hall drops.
    await browser.execute(() => window.dispatchEvent(new Event("offline")));
    await $('[aria-label="Tisch 1 Aktionen"]').click();
    await $('[role="menuitem"]=Tisch sperren').click();
    await expect($('[data-testid="table-1"] svg.lucide-lock')).toBeExisting();
    // Read again from the database, not only shown in advance.
    await goTo("/players");
    await expect($("h1=Spieler")).toBeDisplayed();
    await goTo("/hall");
    await expect($('[data-testid="table-1"] svg.lucide-lock')).toBeExisting();
  });
});
