import { expect, it } from "vitest";
import { beforeInstalling } from "@/features/updates/lib/beforeInstalling";

it("warns while matches are running, and names the other computers", () => {
  const alone = { hosting: false, host: null };
  expect(beforeInstalling(0, alone)).toBe(
    "Turnier-TT legt eine Sicherung an, installiert das Update und startet neu. Alle Ergebnisse bleiben.",
  );
  expect(beforeInstalling(1, alone)).toMatch(/^Gerade läuft ein Spiel\./);
  expect(beforeInstalling(3, alone)).toMatch(/^Gerade laufen 3 Spiele\./);
  const connected = beforeInstalling(0, { hosting: false, host: "192.168.1.5" });
  expect(connected).toMatch(/auch die anderen Rechner/);
  expect(connected).not.toMatch(/nichts eintragen/);
  expect(beforeInstalling(0, { hosting: true, host: null })).toMatch(/nichts eintragen.*auch die anderen Rechner/);
});
