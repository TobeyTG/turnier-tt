import { createServer, type Server } from "node:http";
import { byLabel, goTo, invoke } from "../helpers.ts";

type Received = { path?: string; authorization?: string; body: any };

describe("live sync", () => {
  const received: Received[] = [];
  let server: Server;

  before(async () => {
    server = createServer((req, res) => {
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
    await goTo("/settings");
    await $('[aria-label="Ergebnisse live übertragen"]').click();
    await $("button=Verbindung testen").click();
    await expect($("p*=Verbindung steht")).toBeDisplayed();
    expect(received).toHaveLength(0);
  });

  it("sends every change with the key, and never the key itself as data", async () => {
    await $("button=Eigener Server").click();
    await (await byLabel("Zugangsschlüssel")).setValue("geheim-123");
    await $("button=Speichern").click();
    await expect($("div*=Einstellungen gespeichert")).toBeDisplayed();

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
});
