import { goTo, invoke, openMatches, seedDivisionWithPlayers, textOf } from "../helpers.ts";

type Player = { id: number; first_name: string; last_name: string };

describe("players with the same last name", () => {
  it("get the start of their first name where only the last name fits", async () => {
    const divisionId = await seedDivisionWithPlayers("Namen", 3);
    const players = await invoke<Player[]>("get_players");
    const names: Record<string, [string, string]> = {
      Nr1: ["Tobias", "Oberhuber-Müllerschön"],
      Nr2: ["Timo", "Oberhuber-Müllerschön"],
    };
    for (const player of players) {
      const [first_name, last_name] = names[player.last_name] ?? [player.first_name, player.last_name];
      await invoke("save_player", {
        id: player.id,
        player: { ...player, first_name, last_name },
        divisionIds: [divisionId],
      });
    }
    await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 2 });
    await invoke("draw_groups", { divisionId });
    const shared = (await openMatches(divisionId)).find((m) => {
      const { player1, player2 } = m as unknown as { player1: Player; player2: Player };
      return player1.last_name === player2.last_name;
    })!;
    await invoke("assign_table", { matchId: shared.match.id, table: "1" });
    await goTo("/hall");
    const table = $('[aria-label="Ergebnis Tisch 1 eintragen"]');
    await expect(table).toBeDisplayed();
    // Large tables have the first name below.
    await expect($("span=To.")).not.toBeDisplayed();

    // All in one row, so that they stay narrow.
    await invoke("arrange_tables", {
      positions: Array.from({ length: 10 }, (_, column) => ({ number: column + 1, column, row: 0 })),
    });
    await expect($('[data-testid="hall-layout"]')).toBeExisting();
    while (await $('[aria-label="Tische kleiner"]').isEnabled()) await $('[aria-label="Tische kleiner"]').click();
    await $('[aria-label="Tische größer"]').click();
    await $('[aria-label="Tische größer"]').click();
    await expect($("span=To.")).toBeDisplayed();
    await expect($("span=Ti.")).toBeDisplayed();
    expect(await textOf($('[aria-label="Ergebnis Tisch 1 eintragen"]'))).toContain("Oberhuber-Müllerschön");
  });

  it("leave room for the last name when the first names differ late", async () => {
    const players = await invoke<Player[]>("get_players");
    const divisions = await invoke<{ id: number }[]>("get_divisions");
    for (const [old, first_name] of [
      ["Tobias", "Christian"],
      ["Timo", "Christina"],
    ]) {
      const player = players.find((p) => p.first_name === old)!;
      await invoke("save_player", {
        id: player.id,
        player: { ...player, first_name, last_name: "Schmidt" },
        divisionIds: [divisions[0].id],
      });
    }
    const addition = $("span=Christia.");
    await expect(addition).toBeDisplayed();
    const [nameWidth, end, halfEnd] = await browser.execute(
      (element) => {
        const line = (element as HTMLElement).parentElement!;
        return [
          line.firstElementChild!.getBoundingClientRect().width,
          (element as HTMLElement).getBoundingClientRect().right,
          line.parentElement!.parentElement!.getBoundingClientRect().right,
        ];
      },
      await addition,
    );
    expect(nameWidth).toBeGreaterThan(30);
    expect(end).toBeLessThanOrEqual(halfEnd);
  });

  it("get it in doubles too, whole even on a small table", async () => {
    const divisionId = await seedDivisionWithPlayers("Doppel", 4, { type: "double" });
    const added = (await invoke<Player[]>("get_players")).filter((p) => p.last_name.startsWith("Nr")).slice(-4);
    const firstNames = ["Markus", "Michael", "Wolfgang", "Willi"];
    for (const [i, player] of added.entries())
      await invoke("save_player", {
        id: player.id,
        player: { ...player, first_name: firstNames[i], last_name: "Oberhuber" },
        divisionIds: [divisionId],
      });
    await invoke("pair_players", { divisionId, playerId: added[0].id, partnerId: added[1].id });
    await invoke("pair_players", { divisionId, playerId: added[2].id, partnerId: added[3].id });
    await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 1 });
    await invoke("draw_groups", { divisionId });
    const [{ match }] = await openMatches(divisionId);
    await invoke("assign_table", { matchId: match.id, table: "2" });
    await $('[aria-label="Tische kleiner"]').click();
    for (const addition of ["Ma.", "Mi.", "Wo.", "Wi."]) {
      const shown = $(`span=${addition}`);
      await expect(shown).toBeDisplayed();
      expect(
        await browser.execute((e) => (e as HTMLElement).scrollWidth - (e as HTMLElement).clientWidth, await shown),
      ).toBe(0);
    }
  });
});
