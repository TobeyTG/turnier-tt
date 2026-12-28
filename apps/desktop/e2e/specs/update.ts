import { createServer, type Server } from "node:http";
import { goTo, invoke } from "../helpers.ts";

const url = "http://127.0.0.1:4556";
const news = "## v99.0.0 - 2027-01-10\n\n### Neu\n\n- Ein Knopf für alles";

const sidebarHint = () => $('[data-slot="sidebar-inner"]').$("span=Version 99.0.0 ist da");
const settingsLink = () => $("main main").$("a=Version 99.0.0 ist da");
const button = (label: string) => $("main main").$(`button=${label}`);

describe("updates", () => {
  let server: Server;
  let version = "99.0.0";
  let checks = 0;
  let answer: ((packageBody: string) => void) | undefined;

  before(() => {
    server = createServer((req, res) => {
      if (req.url === "/latest.json") {
        checks++;
        const platforms = { "linux-x86_64": { url: `${url}/package`, signature: "bm90IHNpZ25lZA==" } };
        return void res.writeHead(200).end(JSON.stringify({ version, notes: news, platforms }));
      }
      answer = (body) => res.writeHead(200).end(body);
    });
  });

  after(() => server.close());

  it("starts without a word when it cannot look for updates", async () => {
    await expect($("a=Einstellungen")).toBeDisplayed();
    await expect($("[data-sonner-toast]")).not.toBeExisting();
    await expect($("span*=ist da")).not.toBeExisting();
  });

  it("says in the settings why, and finds the new version once it can", async () => {
    await goTo("/settings/computer");
    await button("Jetzt suchen").click();
    await expect($("p*=Die Updates sind gerade nicht erreichbar")).toBeDisplayed();

    await new Promise<void>((resolve) => server.listen(4556, "127.0.0.1", resolve));
    // A change to the tournament does not repeat the check that failed.
    await invoke("create_division", { division: { name: "Update", win_sets: 3, date: "2026-12-20" } });
    await expect($('[data-slot="sidebar-inner"]').$("span=Update")).toBeDisplayed();
    expect(checks).toBe(0);
    await button("Jetzt suchen").click();
    await expect(settingsLink()).toBeDisplayed();
    await expect(sidebarHint()).toBeDisplayed();
    await browser.saveScreenshot("/results/update-settings.png");
  });

  it("looks by itself at the next start, unless that is switched off", async () => {
    await $("label=Beim Start nach Updates suchen").click();
    const before = checks;
    await browser.refresh();
    await expect(button("Jetzt suchen")).toBeDisplayed();
    await browser.pause(1000);
    expect(checks).toBe(before);

    await $("label=Beim Start nach Updates suchen").click();
    await browser.refresh();
    await expect(sidebarHint()).toBeDisplayed();
    expect(checks).toBeGreaterThan(before);
  });

  it("shows what is new, and can stop a download that goes on behind other pages", async () => {
    await sidebarHint().click();
    await expect($("h2=v99.0.0")).toBeDisplayed();
    await expect($("li=Ein Knopf für alles")).toBeDisplayed();
    await browser.saveScreenshot("/results/update.png");
    await button("Herunterladen").click();
    await browser.waitUntil(() => answer !== undefined);
    await goTo("/players");
    await expect($("h1=Spieler")).toBeDisplayed();
    await goTo("/changelog");
    await expect(button("Abbrechen")).toBeDisplayed();
    // F5 does this on Windows.
    await browser.refresh();
    await button("Abbrechen").click();
    await expect(button("Herunterladen")).toBeDisplayed();
    await expect($("[data-sonner-toast]")).not.toBeExisting();
  });

  it("refuses a package that is not signed, and shows the way by hand", async () => {
    answer = undefined;
    await button("Herunterladen").click();
    await browser.waitUntil(() => answer !== undefined);
    answer!("not what was signed");
    await expect($("[data-sonner-toast]*=Das Update ist beschädigt oder nicht echt")).toBeDisplayed();
    await expect($("a=Download-Seite")).toBeDisplayed();
    await expect(button("Herunterladen")).toBeEnabled();
    await expect(button("Installieren und neu starten")).not.toBeExisting();
    await expect(invoke("install_update")).rejects.toThrow("Das Update ist noch nicht geladen");
  });

  it("offers nothing when this is the newest version", async () => {
    version = "0.0.1";
    await goTo("/settings/computer");
    await button("Jetzt suchen").click();
    await expect($("p*=ist aktuell")).toBeDisplayed();
    await expect(sidebarHint()).not.toBeExisting();
  });
});
