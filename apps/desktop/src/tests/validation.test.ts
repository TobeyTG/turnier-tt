import { describe, expect, it } from "vitest";
import { divisionSchema, formValuesOf } from "@/features/divisions/lib/schema";
import { playerSchema } from "@/features/players/lib/schema";

const messages = (result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  Object.fromEntries((result.error?.issues ?? []).map((issue) => [issue.path.join("."), issue.message]));

describe("division validation", () => {
  const valid = { ...formValuesOf(), name: "Herren A" };

  it("accepts the defaults with a name", () => {
    expect(divisionSchema.safeParse(valid).success).toBe(true);
  });

  it("explains every broken field in German", () => {
    const result = divisionSchema.safeParse({
      ...valid,
      name: "  ",
      ttr_from: Number.NaN,
      winning_points: 30,
      start_money: -1,
      date: "",
      time: "25:00",
    });
    expect(messages(result)).toMatchObject({
      name: "Bitte einen Namen eingeben",
      ttr_from: "Bitte einen TTR-Wert eingeben",
      winning_points: "Höchstens 21",
      start_money: "Darf nicht negativ sein",
      date: "Bitte ein Datum wählen",
      time: "Bitte eine Uhrzeit wählen",
    });
  });

  it("rejects ranges that run backwards", () => {
    const result = divisionSchema.safeParse({
      ...valid,
      ttr_from: 1500,
      ttr_until: 1200,
      birth_year_from: 2010,
      birth_year_till: 2000,
    });
    expect(Object.keys(messages(result))).toEqual(expect.arrayContaining(["ttr_until", "birth_year_till"]));
  });
});

describe("player validation", () => {
  it("needs real names and a plausible TTR", () => {
    const result = playerSchema.safeParse({
      first_name: "T",
      last_name: "",
      club: "",
      pronunciation: "",
      birth_year: 1850,
      ttr: 4000,
      gender: "men",
      division_ids: [],
    });
    expect(Object.keys(messages(result)).toSorted()).toEqual(["birth_year", "first_name", "last_name", "ttr"]);
  });
});
