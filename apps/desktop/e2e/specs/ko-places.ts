import { choose, goTo, invoke, play, seedDivisionWithPlayers } from "../helpers.ts";

const headings = ["Viertelfinale", "Finale", "Spiel um Platz 3", "Platz 5+ · Runde 1", "Spiel um Platz 5"];

describe("playing out all KO places", () => {
  it("lets the losers play on for every place, byes included", async () => {
    const divisionId = await seedDivisionWithPlayers("Alle Plätze", 6, {
      settings: { play_out_all_ko_places: true },
    });
    await invoke("draw_ko", { divisionId, mode: "seeded" });

    await goTo(`/divisions/${divisionId}/ko`);
    for (const heading of headings) await expect($(`h3=${heading}`)).toBeExisting();

    // Played: 2 quarterfinals, 2 semifinals, final, 3rd and 5th place. The byes leave nobody for 7th.
    await play(7);
    await goTo(`/divisions/${divisionId}/ko`);
    await expect($("h3=Spiel um Platz 7")).not.toBeExisting();
    await expect($('[aria-label="Platzierungen"]').$$("li")).toBeElementsArrayOfSize(6);
    await goTo(`/certificates/${divisionId}`);
    await expect($$('[aria-label="Urkunde"]')).toBeElementsArrayOfSize(4);

    // Up to place 8 prints the 5th and 6th place too; pre-printed paper drops the heading.
    await choose($('[aria-label="Urkunden bis Platz"]'), "Bis Platz 8");
    await expect($$('[aria-label="Urkunde"]')).toBeElementsArrayOfSize(6);
    await $("label*=Vordruck").click();
    await expect($("h1=Urkunde")).not.toBeExisting();
    await browser.execute(() => localStorage.removeItem("certificate-layout"));

    await goTo("/winners");
    await expect($("h1=Siegerliste")).toBeDisplayed();
    await expect($$("ol li")).toBeElementsArrayOfSize(4);
  });
});
