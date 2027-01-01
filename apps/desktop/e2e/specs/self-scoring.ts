import { createServer, type Server } from "node:http";
import { goTo, invoke, openMatches, seedDivisionWithPlayers } from "../helpers.ts";

describe("self-scoring", () => {
  const reports: { match_id: number; result: string }[] = [];
  const done: number[] = [];
  const finished: number[] = [];
  let clearedTooEarly = false;
  const selfScoring: boolean[] = [];
  let server: Server;

  before(async () => {
    server = createServer((req, res) => {
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", () => {
        if (req.method === "GET" && req.url?.startsWith("/api/reports?tournament=")) {
          return res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(reports));
        }
        if (req.method === "POST")
          for (const event of JSON.parse(body).events ?? [])
            if (event.destination_table === "tournament") selfScoring.push(!!event.data.self_scoring);
            else if (event.destination_table === "match" && event.data.done) finished.push(event.data.id);
        if (req.method === "DELETE" && req.url === "/api/reports") {
          const ids: number[] = JSON.parse(body).match_ids;
          clearedTooEarly ||= ids.some((id) => !finished.includes(id));
          done.push(...ids);
          reports.splice(0, reports.length, ...reports.filter((r) => !ids.includes(r.match_id)));
        }
        res.writeHead(200).end();
      });
    });
    await new Promise<void>((resolve) => server.listen(4555, "127.0.0.1", resolve));
  });

  after(() => server.close());

  it("comes with the live sync", async () => {
    await goTo("/settings/live");
    await expect($("label=Spieler melden Ergebnisse selbst")).not.toBeExisting();
    await $("button=Live-Übertragung starten").click();
    await $("button=Starten").click();
    // It covers the switch until it has faded out.
    await expect($('[role="alertdialog"]')).not.toBeExisting();
    await $("label=Spieler melden Ergebnisse selbst").click();
    await browser.waitUntil(async () => (await invoke<{ self_scoring: boolean }>("get_tournament")).self_scoring);
  });

  it("takes over a result the players confirmed on Turnier-TT Live", async () => {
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
    expect(clearedTooEarly).toBe(false);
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

  it("tells Live when it stops, and comes back with the next start", async () => {
    await goTo("/settings/live");
    await expect($("button=PIN-Zettel drucken")).toBeDisplayed();
    await expect($("p*=http://127.0.0.1:4555/tournament/")).toBeDisplayed();
    await $("button=Live-Übertragung beenden").click();
    await $('[role="alertdialog"]').$("button=Beenden").click();
    await expect($("button=Live-Übertragung starten")).toBeDisplayed();
    expect(selfScoring.at(-1)).toBe(false);
    await $("button=Live-Übertragung starten").click();
    await $("button=Starten").click();
    await expect($("button=PIN-Zettel drucken")).toBeDisplayed();
  });

  it("prints a notice with the code of the tournament page", async () => {
    await goTo("/live-poster");
    await expect($('[aria-label="QR-Code"] svg')).toBeExisting();
    await expect($("p*=/tournament/")).not.toHaveText(expect.stringContaining("melden"));
  });

  it("notices that the server is gone, and warns that phones still take results", async () => {
    await goTo("/settings/live");
    await expect($("p*=Alle Änderungen gehen raus")).toBeDisplayed();
    server.close();
    server.closeAllConnections();
    await expect($("span=Live-Ergebnisse gestört")).toBeDisplayed();
    await $("button=Live-Übertragung beenden").click();
    await $('[role="alertdialog"]').$("button=Beenden").click();
    await expect($("div*=Handys nehmen dort weiter Ergebnisse an")).toBeDisplayed();
    await expect($("button=Live-Übertragung starten")).toBeDisplayed();
  });
});
