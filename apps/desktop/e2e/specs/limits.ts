import { goTo, invoke } from "../helpers.ts";

type Division = { id: number; name: string };

describe("class limits", () => {
  it("refuses a player who does not fit the class", async () => {
    await invoke("create_division", {
      division: { name: "Jugend U15", division_type: "single", date: new Date().toISOString(), birth_year_from: 2012 },
    });
    const divisionId = (await invoke<Division[]>("get_divisions")).find((d) => d.name === "Jugend U15")!.id;
    const save = (last_name: string, birth_year: number) =>
      invoke("save_player", {
        id: null,
        player: { first_name: "Kim", last_name, club: "TTC", birth_year, ttr: 1200, gender: "men" },
        divisionIds: [divisionId],
      }).then(
        () => "ok",
        (e: Error) => e.message,
      );

    expect(await save("Alt", 2009)).toContain("Kim Alt passt nicht in Jugend U15: Jahrgang 2009 (erlaubt ab 2012)");
    expect(await save("Jung", 2013)).toBe("ok");

    await goTo(`/divisions/${divisionId}/players`);
    await expect($("td*=Jung")).toBeDisplayed();
    await expect($("td*=Alt")).not.toBeExisting();
  });
});
