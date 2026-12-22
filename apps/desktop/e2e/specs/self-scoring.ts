import { createServer, type Server } from "node:http";
import { byLabel, goTo, invoke, openMatches, seedDivisionWithPlayers } from "../helpers.ts";

describe("self-scoring", () => {
  const reports: { match_id: number; result: string }[] = [];
  const done: number[] = [];
  let server: Server;

  before(async () => {
    server = createServer((req, res) => {
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", () => {
        if (req.method === "GET" && req.url?.startsWith("/api/reports?tournament=")) {
          return res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(reports));
        }
        if (req.method === "DELETE" && req.url === "/api/reports") {
          const ids: number[] = JSON.parse(body).match_ids;
          done.push(...ids);
          reports.splice(0, reports.length, ...reports.filter((r) => !ids.includes(r.match_id)));
        }
        res.writeHead(200).end();
      });
    });
    await new Promise<void>((resolve) => server.listen(4555, "127.0.0.1", resolve));
  });

  after(() => server.close());

  it("needs the live sync", async () => {
    await goTo("/settings");
    await $("label=Spieler melden Ergebnisse selbst").click();
    await $("button=Speichern").click();
    await expect($("div*=Die Ergebnismeldung läuft über Turnier-TT Live")).toBeDisplayed();
  });

  it("takes over a result the players confirmed on Turnier-TT Live", async () => {
    await $("label=Ergebnisse live übertragen").click();
    await (await byLabel("Zugangsschlüssel")).setValue("geheim-123");
    await $("button=Speichern").click();
    await expect($("div*=Einstellungen gespeichert")).toBeDisplayed();

    const divisionId = await seedDivisionWithPlayers("Selbst Herren", 2);
    await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 1 });
    await invoke("draw_groups", { divisionId });
    const [match] = await openMatches(divisionId);
    reports.push({ match_id: match.match.id, result: "11:5 9:11 11:7 11:3" });

    await browser.waitUntil(async () => (await openMatches(divisionId)).length === 0, {
      timeout: 20_000,
      timeoutMsg: "the reported result was never entered",
    });
    await browser.waitUntil(() => done.includes(match.match.id), { timeoutMsg: "the report was never cleared" });
  });

  it("shows each player's PIN and offers the PIN slips", async () => {
    const [player] = await invoke<{ id: number; pin: string }[]>("get_players");
    expect(player.pin).toMatch(/^\d{6}$/);
    await goTo("/players");
    await $('button[aria-label="Weitere Aktionen"]').click();
    await expect($("div=PIN-Zettel drucken")).toBeDisplayed();
    await expect($("div=Aushang Live mit QR-Code")).toBeDisplayed();
    await goTo(`/players?player=${player.id}`);
    await expect($(`span=${player.pin}`)).toBeDisplayed();
  });

  it("prints a notice with the code of the tournament page", async () => {
    await goTo("/live-poster");
    await expect($('[aria-label="QR-Code"] svg')).toBeExisting();
    await expect($("p*=/tournament/")).not.toHaveText(expect.stringContaining("melden"));
  });
});
