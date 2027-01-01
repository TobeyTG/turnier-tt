import { dragByKeys, goTo, invoke, openMatches } from "../helpers.ts";

describe("Zeitplan by keyboard", () => {
  it("puts a match with long names on the chosen table, though its card is wider than a column", async () => {
    await invoke("create_division", {
      division: { name: "Herren A", division_type: "single", win_sets: 3, date: new Date().toISOString() },
    });
    const [division] = await invoke<{ id: number }[]>("get_divisions");
    for (const [index, last_name] of ["Hoffmann", "Zimmermann", "Blättermann", "Schneider"].entries())
      await invoke("save_player", {
        id: null,
        player: {
          first_name: "Maximilian-Alexander",
          last_name,
          club: "Verein",
          birth_year: 1990,
          ttr: 1500 - index,
          gender: "men",
        },
        divisionIds: [division!.id],
      });
    await invoke("setup_groups", { divisionId: division!.id, groupCount: 1, qualifyingPlaces: 2 });
    await invoke("draw_groups", { divisionId: division!.id });
    const [moved, other] = await openMatches(division!.id);
    await invoke("plan_matches", {
      slots: [
        { match_id: moved!.match.id, at: "2030-01-05T10:00", table: 1 },
        { match_id: other!.match.id, at: "2030-01-05T10:20", table: 4 },
      ],
    });

    await goTo("/schedule");
    const chip = () => $(`[data-testid="plan-${moved!.match.id}"]`);
    const expectPlace = async (place: string) => {
      await browser.waitUntil(
        () =>
          browser.execute(
            (id, expected) => {
              const cell = document.querySelector(`[data-testid="plan-${id}"]`)?.closest("td");
              return `${cell?.closest("tr")?.dataset.testid} ${cell?.cellIndex}` === expected;
            },
            moved!.match.id,
            place,
          ),
        { timeoutMsg: `the match never came to ${place}` },
      );
      await browser.pause(300);
    };
    await expectPlace("row-10:00 1");
    for (const [arrow, place] of [
      ["ArrowRight", "row-10:00 2"],
      ["ArrowDown", "row-10:20 2"],
      ["ArrowLeft", "row-10:20 1"],
    ] as const) {
      await dragByKeys(chip(), arrow);
      await expectPlace(place);
    }
  });
});
