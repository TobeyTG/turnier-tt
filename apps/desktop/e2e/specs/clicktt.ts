import { goTo, invoke, openMatches } from "../helpers.ts";

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<tournament name="Vereinsmeisterschaft" table-count="8">
  <competition competition-id="C1" age-group="Jugend 15" type="Einzel" start-date="2026-12-20 10:00">
    <players>
      <player type="single" id="P1"><person firstname="Lina" lastname="Köhler" birthyear="2012" sex="2" club-name="TTC Süd" ttr="980"/></player>
      <player type="single" id="P2"><person firstname="Ben" lastname="Arndt" birthyear="2011" sex="1" club-name="TTC Süd" ttr="1040"/></player>
    </players>
  </competition>
</tournament>`;

describe("click-TT import", () => {
  it("creates the classes and enters the players", async () => {
    const summary = await invoke<{ entries: number }>("import_clicktt", {
      file: Array.from(new TextEncoder().encode(xml)),
    });
    expect(summary.entries).toBe(2);

    await goTo("/divisions");
    await expect($("td=Jugend 15 Einzel")).toBeDisplayed();
    await goTo("/players");
    await expect($("button=Importieren")).toBeDisplayed();
    await expect($("td*=Köhler")).toBeDisplayed();

    const players = await invoke<{ id: number; last_name: string }[]>("get_players");
    await goTo(`/players?player=${players.find((p) => p.last_name === "Köhler")!.id}`);
    await expect($("p*=bleiben für den Export so")).toBeDisplayed();
    await expect($('input[name="last_name"]')).toHaveAttribute("readonly");
  });

  it("writes the results back for click-TT", async () => {
    const [division] = await invoke<{ id: number }[]>("get_divisions");
    await invoke("setup_groups", { divisionId: division.id, groupCount: 1, qualifyingPlaces: 1 });
    await invoke("draw_groups", { divisionId: division.id });
    const [match] = await openMatches(division.id);
    await invoke("enter_result", { matchId: match.match.id, input: "5 -8 9 7" });

    const result = await invoke<{ xml: string; matches: number }>("export_clicktt", { onlySingles: false });
    expect(result.matches).toBe(1);
    expect(result.xml).toMatch(/<match nr="1" group="Gruppe A" player-a="P\d" player-b="P\d"/);
    expect(result.xml).toContain('sets-a="3"');

    await goTo("/results");
    await expect($("button=click-TT-Export")).toBeDisplayed();
  });

  it("names who withdrew in click-TT since the last import", async () => {
    const later = xml.replace(/<player type="single" id="P2">.*<\/player>\n/, "");
    const summary = await invoke<{ withdrawn: { name: string; drawn: boolean }[] }>("import_clicktt", {
      file: Array.from(new TextEncoder().encode(later)),
    });
    expect(summary.withdrawn).toEqual([expect.objectContaining({ name: "Ben Arndt", drawn: true })]);
  });
});
