import { choose, goTo, invoke, seedDivisionWithPlayers } from "../helpers.ts";

type Participant = { player: { last_name: string }; is_present: boolean };

/** Waits for the header to read "<paid> € von <total> € kassiert". */
const expectCollected = (paid: string, total: string) =>
  browser.waitUntil(
    async () =>
      (await browser.execute(() => document.body.textContent ?? "")).includes(
        `${paid}\u00a0€ von ${total}\u00a0€ kassiert`,
      ),
    { timeoutMsg: `expected ${paid} € of ${total} € collected` },
  );

describe("cash desk", () => {
  it("collects entry fees, also for a whole club, and cancels a payment", async () => {
    const divisionId = await seedDivisionWithPlayers("Kasse", 3, { settings: { start_money: 8 } });
    await goTo("/cash");
    await expectCollected("0,00", "24,00");

    await $("//tr[contains(., 'Nr1, Spieler')]//button[.='Kassieren']").click();
    await expect($$("span=bezahlt")).toBeElementsArrayOfSize(1);
    const participants = await invoke<Participant[]>("get_participants", { divisionId });
    expect(participants.find((p) => p.player.last_name === "Nr1")?.is_present).toBe(true);

    await choose($('[aria-label="Verein"]'), "Verein 2");
    await $("button*=Verein zahlt alles").click();
    await expect($$("span=bezahlt")).toBeElementsArrayOfSize(1);
    await expectCollected("16,00", "24,00");

    await choose($('[aria-label="Verein"]'), "Alle Vereine");
    await $("//tr[contains(., 'Nr1, Spieler')]//button[.='Storno']").click();
    await expectCollected("8,00", "24,00");
  });
});
