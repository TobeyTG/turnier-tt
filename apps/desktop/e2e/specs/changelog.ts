const bodyText = () => browser.execute(() => document.body.textContent ?? "");

describe("changelog", () => {
  it("lists the releases, opened from the settings", async () => {
    await $("a=Einstellungen").click();
    await $("a=Neuigkeiten").click();
    await expect(browser).toHaveUrl(expect.stringContaining("/changelog"));
    await expect($("h2=v0.0.6")).toBeDisplayed();
    expect(await bodyText()).toContain("installiert");
    await browser.saveScreenshot("/results/changelog.png");
  });

  it("points to what is new once after an update", async () => {
    await browser.execute(() => localStorage.setItem("seen-version", "v0.0.1"));
    await browser.refresh();
    await browser.waitUntil(async () => (await bodyText()).includes("ist installiert"), {
      timeoutMsg: "no update notice",
    });
    await $("button=Was ist neu?").click();
    await expect(browser).toHaveUrl(expect.stringContaining("/changelog"));

    await browser.refresh();
    await $("h2=v0.0.6").waitForDisplayed();
    expect(await bodyText()).not.toContain("ist installiert");
  });
});
