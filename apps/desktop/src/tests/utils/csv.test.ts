import { parsePlayersCSV } from "@/utils/csv";
import { describe, expect, it } from "vitest";

describe("parsePlayersCSV", () => {
  it("reads rows, skips blank lines and handles CRLF", () => {
    const rows = parsePlayersCSV("Muster;Max;TTC Nord;Herren;1990;1650;M\r\n\r\nDoe;Jane;;Damen;2001;1400;W\r\n");
    expect(rows).toEqual([
      {
        player: {
          first_name: "Max",
          last_name: "Muster",
          club: "TTC Nord",
          birth_year: 1990,
          ttr: 1650,
          gender: "men",
        },
        division: "Herren",
      },
      {
        player: { first_name: "Jane", last_name: "Doe", club: null, birth_year: 2001, ttr: 1400, gender: "woman" },
        division: "Damen",
      },
    ]);
  });
});
