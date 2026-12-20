import { goTo, invoke } from "../helpers.ts";

type Division = { id: number; name: string };
type GroupMatch = { match: { round: number | null }; player1: { club: string }; player2: { club: string } };

describe("group draw", () => {
  it("lets players of the same club meet in round 1", async () => {
    await invoke("create_division", {
      division: { name: "Jungen", division_type: "single", win_sets: 3, date: new Date().toISOString() },
    });
    const divisionId = (await invoke<Division[]>("get_divisions")).find((d) => d.name === "Jungen")!.id;
    const clubs = ["TTC Ost", "SV West", "TSV Nord", "TTC Ost"];
    for (const [i, club] of clubs.entries()) {
      await invoke("save_player", {
        id: null,
        player: { first_name: "Kind", last_name: `K${i}`, club, birth_year: 2012, ttr: 1500 - i * 50, gender: "men" },
        divisionIds: [divisionId],
      });
    }
    await invoke("setup_groups", { divisionId, groupCount: 1, qualifyingPlaces: 2 });
    await invoke("draw_groups", { divisionId });

    const matches = await invoke<GroupMatch[]>("get_matches_by_division_id_not_done", { divisionId });
    const roundOne = matches.filter((m) => m.match.round === 1);
    expect(roundOne).toHaveLength(2);
    expect(roundOne.some((m) => m.player1.club === "TTC Ost" && m.player2.club === "TTC Ost")).toBe(true);

    await goTo("/hall");
    await expect($$('[data-testid^="match-"]')).toBeElementsArrayOfSize(6);
    await expect($$("span=gleicher Verein")).toBeElementsArrayOfSize(1);
  });
});
