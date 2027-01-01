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
    const divisionId = await seedDivisionWithPlayers("Kasse", 3, {
      settings: { start_money: 8, late_registration_fee: 2 },
    });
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
    await $("//tr[contains(., 'Nr1, Spieler')]//button[@aria-label='Zahlung']").click();
    await $('[role="menuitem"]=Storno').click();
    await expectCollected("8,00", "24,00");
  });

  it("adds the late fee and collects what is still open", async () => {
    await $("//tr[contains(., 'Nr1, Spieler')]//button[.='Kassieren']").click();
    await expectCollected("16,00", "24,00");
    await $('[aria-label="Nr1, Spieler nachgemeldet"]').click();
    await expectCollected("16,00", "26,00");
    await $("button=2,00\u00a0€ nachkassieren").click();
    await expectCollected("18,00", "26,00");
    const players = await invoke<{ last_name: string; paid_amount: number | null }[]>("get_players");
    expect(players.find((p) => p.last_name === "Nr1")?.paid_amount).toBe(10);
  });

  it("opens the receipt of a single player, and none without a payment", async () => {
    const players = await invoke<{ id: number; last_name: string }[]>("get_players");
    const idOf = (name: string) => players.find((p) => p.last_name === name)!.id;
    await goTo(`/receipt?players=${idOf("Nr1")}`);
    await expect($("h1=Quittung")).toBeDisplayed();
    await expect($("strong=Nr1, Spieler")).toBeDisplayed();
    await goTo(`/receipt?players=${idOf("Nr3")}`);
    await expect($("p=Hier ist nichts bezahlt.")).toBeDisplayed();
  });
});
