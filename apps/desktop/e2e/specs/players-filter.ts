import { choose, goTo, invoke, seedDivisionWithPlayers } from "../helpers.ts";

describe("players filter", () => {
  it("finds players without a Spielklasse", async () => {
    await seedDivisionWithPlayers("Herren D", 2);
    await invoke("save_player", {
      id: null,
      player: { first_name: "Ohne", last_name: "Klasse", club: "TTV", birth_year: 1980, ttr: 1400, gender: "men" },
      divisionIds: [],
    });
    await goTo("/players");
    await expect($$("tbody tr")).toBeElementsArrayOfSize(3);

    await choose($('[aria-label="Spielklasse"]'), "Ohne Spielklasse");
    await expect($$("tbody tr")).toBeElementsArrayOfSize(1);
    await expect($("td=Klasse")).toBeDisplayed();

    await choose($('[aria-label="Spielklasse"]'), "Herren D");
    await expect($$("tbody tr")).toBeElementsArrayOfSize(2);

    await choose($('[aria-label="Spielklasse"]'), "Alle Einzel");
    await expect($$("tbody tr")).toBeElementsArrayOfSize(2);
  });
});
