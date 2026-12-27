import { connect, createServer, type Socket } from "node:net";
import { byLabel, expectText, goTo, invoke, textOf } from "../helpers.ts";

/** Stands between the app and its host, which is the same app here, and breaks the connection. */
let network: "up" | "down" | "loses the answer" = "up";
const sockets = new Set<Socket>();
const cable = createServer((client) => {
  if (network !== "up") return void client.destroy();
  const host = connect(7373, "127.0.0.1");
  for (const socket of [client, host]) {
    sockets.add(socket);
    socket.on("error", () => {});
    socket.on("close", () => {
      sockets.delete(socket);
      client.destroy();
      host.destroy();
    });
  }
  client.on("data", (data) => host.write(data));
  host.on("data", (data) => {
    if (network === "loses the answer") client.destroy();
    else client.write(data);
  });
});

const connected = async () => (await invoke<{ connected: boolean }>("get_network")).connected;

const fillIn = async (lastName: string) => {
  await goTo("/players");
  await $("button=Neuer Spieler").click();
  await (await byLabel("Vorname")).setValue("Dora");
  await (await byLabel("Nachname")).setValue(lastName);
};
const count = async (lastName: string) =>
  (await invoke<{ last_name: string }[]>("get_players")).filter((p) => p.last_name === lastName).length;

async function saveAndLoseTheAnswer() {
  // The request has to reach the host, so it needs an open connection that nothing else takes: not
  // while the app still reloads everything after a reconnect.
  await browser.waitUntil(connected);
  await browser.pause(500);
  await invoke("get_players");
  network = "loses the answer";
  await $("button=Spieler anlegen").click();
}

describe("a lost connection to the host", () => {
  before(async () => {
    await new Promise<void>((resolve) => cable.listen(7399, "127.0.0.1", resolve));
    const { code } = await invoke<{ code: string }>("set_hosting", { hosting: true });
    await invoke("connect_host", { address: "127.0.0.1:7399", code });
    await browser.waitUntil(connected);
  });

  after(() => {
    sockets.forEach((socket) => socket.destroy());
    cable.close();
  });

  it("saves a player once when the answer gets lost for a moment", async () => {
    await fillIn("Kurz");
    await saveAndLoseTheAnswer();
    await browser.pause(1500);
    network = "up";
    await expect($("div*=Spieler wurde erstellt")).toBeDisplayed();
    expect(await count("Kurz")).toBe(1);
  });

  it("saves a player once when the user has to save again", async () => {
    await fillIn("Lang");
    await saveAndLoseTheAnswer();
    // The app keeps asking for ten seconds first.
    await browser.waitUntil(async () => (await textOf($("body"))).includes("trotzdem gespeichert"), {
      timeout: 20_000,
      interval: 200,
    });
    network = "up";
    await $("button=Spieler anlegen").click();
    await expect($("div*=Spieler wurde erstellt")).toBeDisplayed();
    expect(await count("Lang")).toBe(1);
  });

  it("is back within seconds, and the page that failed loads by itself", async () => {
    await browser.waitUntil(connected);
    await goTo("/settings");
    network = "down";
    sockets.forEach((socket) => socket.destroy());
    await expect($("span*=Keine Verbindung zu")).toBeDisplayed();
    await goTo("/cash");
    await expectText($("body"), "Diese Seite konnte nicht geladen werden");

    network = "up";
    await expect($("span*=Verbunden mit")).toBeDisplayed();
    await expect($("button=Erneut versuchen")).not.toBeExisting();
    await expectText($("body"), "kassiert");
  });
});
