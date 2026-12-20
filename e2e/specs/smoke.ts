describe("app start", () => {
  it("shows the start page", async () => {
    await expect($("a=Spielklasse erstellen")).toBeDisplayed();
  });
});
