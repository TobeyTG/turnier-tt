import { expect, it } from "vitest";
import { beforeInstalling } from "@/features/updates/lib/beforeInstalling";

it("warns while matches are running, and names the other computers", () => {
  expect(beforeInstalling(0, false)).toBe(
    "Turnier-TT legt eine Sicherung an, installiert das Update und startet neu. Alle Ergebnisse bleiben.",
  );
  expect(beforeInstalling(1, false)).toMatch(/^Gerade läuft ein Spiel\./);
  expect(beforeInstalling(3, false)).toMatch(/^Gerade laufen 3 Spiele\./);
  expect(beforeInstalling(0, true)).toMatch(/auch die anderen Rechner/);
});
