import { spawn } from "node:child_process";
import { once } from "node:events";
import { goTo, invoke } from "../helpers.ts";

async function startAgain() {
  const second = spawn("../src-tauri/target/debug/TurnierTT", { stdio: "inherit", timeout: 10_000 });
  const [code] = await once(second, "exit");
  expect(code).toBe(0);
}

describe("starting the app while it is running", () => {
  it("ends the second copy and leaves the first as it is", async () => {
    await goTo("/settings");
    await startAgain();
    expect(await browser.getWindowHandles()).toHaveLength(1);
    expect(new URL(await browser.getUrl()).pathname).toBe("/settings");
  });

  it("opens the main window again when only another window is left", async () => {
    await invoke("create_window", { url: "/display", label: "display-1", title: "Anzeige" });
    await browser.waitUntil(async () => (await browser.getWindowHandles()).length === 2);
    // The driver's own way closes only the page, and the app would still count the window.
    await invoke("plugin:window|destroy", { label: "main" }).catch(() => undefined);
    await browser.waitUntil(async () => (await browser.getWindowHandles()).length === 1);
    const [display] = await browser.getWindowHandles();
    await Promise.all([startAgain(), startAgain()]);
    await browser.waitUntil(async () => (await browser.getWindowHandles()).length === 2);
    await browser.switchToWindow((await browser.getWindowHandles()).find((handle) => handle !== display)!);
    await expect($("nav")).toBeDisplayed();
    await expect($("#loading")).not.toBeExisting();
    expect(await invoke("plugin:window|is_visible", { label: "main" })).toBe(true);
    expect(await browser.getWindowHandles()).toHaveLength(2);
  });
});
