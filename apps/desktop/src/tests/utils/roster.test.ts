import { decodeText, parseRoster } from "@/utils/roster";
import { describe, expect, it } from "vitest";

describe("parseRoster", () => {
  it("finds the columns by their header, in any order", () => {
    const rows = parseRoster(
      'Verein;Nachname;Vorname;Geschlecht;Geburtsdatum;TTR;Q-TTR\r\n"TTC Nord; e.V.";Muster;Max;männlich;12.03.1990;1600;1650\r\n',
    );
    expect(rows).toEqual([
      { first_name: "Max", last_name: "Muster", club: "TTC Nord; e.V.", birth_year: 1990, ttr: 1650, gender: "men" },
    ]);
  });

  it("splits a combined name and tolerates missing columns", () => {
    expect(parseRoster('Name,Verein\n"Doe, Jane",SV Süd\n')).toEqual([
      { first_name: "Jane", last_name: "Doe", club: "SV Süd", birth_year: null, ttr: null, gender: null },
    ]);
  });

  it("rejects a file without names", () => {
    expect(() => parseRoster("a;b\n1;2")).toThrow("Nachname");
  });

  it("reads Windows-1252 downloads", () => {
    expect(decodeText(new Uint8Array([0x53, 0xfc, 0x64]))).toBe("Süd");
  });
});
