import { goTo, invoke, openMatches, play, seedDivisionWithPlayers } from "../helpers.ts";

type Participant = { player: { last_name: string }; set_position: number | null; is_present: boolean };

describe("Endrunde and Trostrunde", () => {
  it("starts follow-up classes from the group places", async () => {
    const divisionId = await seedDivisionWithPlayers("Vorrunde", 6);
    await invoke("setup_groups", { divisionId, groupCount: 2, qualifyingPlaces: 2 });
    await invoke("draw_groups", { divisionId });
    await play(6);

    await goTo(`/divisions/${divisionId}/groups`);
    await $("button=Endrunde als Spielklasse").click();
    await expect($("h1*=Vorrunde – Endrunde")).toBeDisplayed();
    const finalId = Number((await browser.getUrl()).match(/divisions\/(\d+)/)![1]);
    const finals = await invoke<Participant[]>("get_participants", { divisionId: finalId });
    expect(finals).toHaveLength(4);
    expect(finals.map((p) => p.set_position)).toEqual([1, 2, 3, 4]);
    expect(finals.every((p) => p.is_present)).toBe(true);

    await invoke("setup_groups", { divisionId: finalId, groupCount: 1, qualifyingPlaces: 2 });
    await invoke("draw_groups", { divisionId: finalId });
    expect(await openMatches(finalId)).toHaveLength(4);

    await goTo(`/divisions/${divisionId}/groups`);
    await $("button=Trostrunde als Spielklasse").click();
    await expect($("h1*=Vorrunde – Trostrunde")).toBeDisplayed();
    await expect($$("tbody tr")).toBeElementsArrayOfSize(2);
  });
});
