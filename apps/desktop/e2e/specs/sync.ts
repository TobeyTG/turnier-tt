import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { byLabel, goTo, invoke } from "../helpers.ts";

type Received = { path?: string; authorization?: string; body: any };

describe("live sync", () => {
  const received: Received[] = [];
  let server: Server;
  let online = true;
  const deleted = () => received.find((r) => r.path === "/api/delete");

  before(async () => {
    server = createServer((req, res) => {
      if (!online) return void req.socket.destroy();
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", () => {
        if (req.method === "GET") return res.writeHead(200).end(JSON.stringify({ service: "turnier-tt-live" }));
        received.push({
          path: req.url,
          authorization: req.headers.authorization,
          body: JSON.parse(body || "null"),
        });
        res.writeHead(200).end();
      });
    });
    await new Promise<void>((resolve) => server.listen(4555, "127.0.0.1", resolve));
  });

  after(() => server.close());

  it("tests the connection without sending anything", async () => {
    await goTo("/settings/live");
    await $("button=Verbindung testen").click();
    await expect($("p*=Verbindung steht")).toBeDisplayed();
    expect(received).toHaveLength(0);
  });

  it("sends every change with the key, and never the key itself as data", async () => {
    await $("button=Eigener Server").click();
    await (await byLabel("Zugangsschlüssel")).setValue("geheim-123");
    await $("button=Live-Übertragung starten").click();
    await $("button=Starten").click();
    await expect($("button=Live-Übertragung beenden")).toBeDisplayed();

    await invoke("create_division", {
      division: { name: "Sync Herren", win_sets: 3, date: "2026-12-20" },
    });
    await browser.waitUntil(
      () => received.some((r) => r.body?.events?.some((e: any) => e.destination_table === "division")),
      {
        timeout: 15_000,
        timeoutMsg: "the division never reached the server",
      },
    );

    expect(received.every((r) => r.path === "/api/sync")).toBe(true);
    expect(received.every((r) => r.authorization === "Bearer geheim-123")).toBe(true);
    expect(JSON.stringify(received.map((r) => r.body))).not.toContain("geheim-123");
    const division = received.find((r) => r.body.events.some((e: any) => e.destination_table === "division"))!;
    expect(division.body.tournament.uuid).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("deletes a wiped tournament from the server once there is internet again", async () => {
    const { uuid } = await invoke<{ uuid: string }>("get_tournament");
    online = false;
    await goTo("/settings/data");
    await $("button=Alle Daten löschen").click();
    await $("button=Alles löschen").click();
    await expect($("div*=Alle Daten wurden gelöscht")).toBeDisplayed();

    online = true;
    // It tries again after 30 seconds.
    await browser.waitUntil(() => !!deleted(), { timeout: 45_000, timeoutMsg: "the server never heard of it" });
    expect(deleted()!.body.id).toBe(uuid);
    expect(deleted()!.authorization).toBe("Bearer geheim-123");
  });

  it("replaces a tournament on the server with a backup restored without internet", async () => {
    const file = join(tmpdir(), `turnier-tt-e2e-live-${process.pid}.sqlite`);
    const tournament = await invoke<{ uuid: string }>("get_tournament");
    await invoke("change_tournament", { uuid: tournament.uuid, change: { name: "Pokal", sync_data: true } });
    await browser.waitUntil(() => received.some((r) => r.body?.tournament?.uuid === tournament.uuid));
    await invoke("backup_database", { path: file });

    online = false;
    await invoke("restore_database", { path: file, withoutBackup: false });
    received.length = 0;
    online = true;
    await browser.waitUntil(() => received.length > 1, { timeout: 45_000 });
    expect(received[0].path).toBe("/api/delete");
    expect(received[0].body.id).toBe(tournament.uuid);
    expect(received[1].path).toBe("/api/sync");
  });
});
