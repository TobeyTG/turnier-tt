import { spawn, type ChildProcess } from "node:child_process";
import { rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

if (!process.env.E2E_CONTAINER) {
  throw new Error("Run the e2e tests with e2e/run.sh: each test wipes the app's database.");
}

// specs/sync.ts receives what the app syncs on this port.
process.env.LIVE_URL = "http://127.0.0.1:4555";
// specs/update.ts answers here when the app looks for a new version.
process.env.TURNIER_TT_UPDATE_URL = "http://127.0.0.1:4556/latest.json";

const dataDir = join(homedir(), ".local/share/turnier-tt");
let driver: ChildProcess | undefined;

export const config: WebdriverIO.Config = {
  runner: "local",
  specs: ["./specs/**/*.ts"],
  maxInstances: 1,
  hostname: "127.0.0.1",
  port: 4444,
  capabilities: [
    { "tauri:options": { application: "../src-tauri/target/debug/TurnierTT" } } as WebdriverIO.Capabilities,
  ],
  logLevel: "warn",
  waitforTimeout: 10_000,
  framework: "mocha",
  reporters: ["spec"],
  mochaOpts: { ui: "bdd", timeout: 120_000 },

  beforeSession() {
    rmSync(dataDir, { recursive: true, force: true });
    driver = spawn("tauri-driver", [], { stdio: [null, process.stdout, process.stderr] });
  },
  async before() {
    await browser.setWindowSize(1600, 1000);
    await browser.waitUntil(async () => {
      try {
        for (const handle of await browser.getWindowHandles()) {
          await browser.switchToWindow(handle);
          if (!(await browser.getUrl()).includes("splashscreen")) return true;
        }
      } catch {
        // The splash screen closed while it was asked for its address.
      }
      return false;
    });
  },
  async afterTest(test, _context, { passed }) {
    if (!passed) await browser.saveScreenshot(`/results/${test.parent} - ${test.title}.png`.replaceAll(" ", "_"));
  },
  afterSession() {
    driver?.kill();
  },
};
