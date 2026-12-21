import { choose, goTo } from "../helpers.ts";

const sheets = () => $$('[aria-label="Schiedsrichterzettel"]');

describe("print preview", () => {
  it("shows every printout and switches the score sheet format", async () => {
    await goTo("/settings");
    await expect($("button=Druckvorschau")).toBeDisplayed();

    await goTo("/print-preview");
    // 2× A5 + 4× A6 + 1× A6, and one certificate.
    await expect(sheets()).toBeElementsArrayOfSize(7);
    await expect($$('[aria-label="Urkunde"]')).toBeElementsArrayOfSize(1);
    await browser.saveScreenshot("/results/print-preview.png");

    await $$("button=Verwenden")[0].click(); // 4× A6 auf A4
    await goTo("/sheets?blank=5");
    await expect(sheets()).toBeElementsArrayOfSize(5);
    await browser.saveScreenshot("/results/sheets-format.png");

    await choose($('[aria-label="Format"]'), "2× A5 auf A4");
    await goTo("/print-preview");
    await expect($("span=Verwendet")).toBeDisplayed();
  });

  it("says where sheets print on a system without direct printing", async () => {
    await goTo("/settings");
    await expect($("p*=Direkt drucken geht nur unter Windows")).toBeDisplayed();
    await expect($("button=Testseite drucken")).not.toBeExisting();
  });
});
