import { choose, goTo, play, seedDivisionWithPlayers } from "../helpers.ts";

describe("double KO", () => {
  it("is chosen as the system and played through the losers bracket to the final", async () => {
    const divisionId = await seedDivisionWithPlayers("Doppel-KO", 4);

    await goTo(`/divisions/${divisionId}/settings`);
    await choose($('[aria-label="Spielsystem"]'), "Doppel-KO");
    await $("label=Rückspiel im Finale, wenn der Sieger der Verliererrunde gewinnt").click();
    await $("button=Änderungen speichern").click();
    await expect($("div*=Gespeichert")).toBeDisplayed();
    await expect($("a=Gruppen")).not.toBeExisting();
    await expect($("p*=KO-Phase")).toBeExisting();

    await $("a=KO").click();
    await $("button=KO auslosen (gesetzt)").click();
    for (const heading of ["Hauptrunde · Halbfinale", "Verliererrunde · Finale", "Finale", "Rückspiel, falls nötig"])
      await expect($(`h3=${heading}`)).toBeExisting();

    // 3 in the winners bracket, 2 in the losers bracket, the final. The unbeaten player wins it.
    await play(6);
    await goTo(`/divisions/${divisionId}/ko`);
    await expect($("h3=Rückspiel, falls nötig")).not.toBeExisting();
    await expect($('[aria-label="Platzierungen"]').$$("li")).toBeElementsArrayOfSize(4);
  });
});
