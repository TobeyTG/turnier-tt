import { z } from "zod";
import type { Division_Deserialize } from "@/bindings";
import type { Division } from "@/types/db";
import { currentYear, intIn, money, text } from "@/utils/validation";

export const divisionSchema = z
  .object({
    name: text(50).min(1, "Bitte einen Namen eingeben"),
    division_type: z.enum(["single", "double", "mixed", "team"]),
    gender: z.enum(["men", "woman", "mixed"]),
    birth_year_from: intIn(1900, currentYear, "ein Jahr"),
    birth_year_till: intIn(1900, currentYear, "ein Jahr"),
    ttr_from: intIn(0, 9999, "einen TTR-Wert"),
    ttr_until: intIn(0, 9999, "einen TTR-Wert"),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Bitte ein Datum wählen"),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Bitte eine Uhrzeit wählen"),
    start_money: money,
    late_registration_fee: money,
    win_sets: z.enum(["2", "3", "4", "34"]),
    winning_points: intIn(5, 21),
    ko_rounds: intIn(0, 7),
    play_out_third_place: z.boolean(),
    play_out_all_ko_places: z.boolean(),
    ko_troust_round: z.boolean(),
    system: z.enum(["groups_ko", "groups", "ko", "double_ko", "cup"]),
    final_rematch: z.boolean(),
    match_minutes: intIn(5, 180).nullable(),
    team_system: z.enum(["bundessystem", "werner_scheffler", "paarkreuz", "braunschweiger", "swaythling", "corbillon"]),
    play_all: z.boolean(),
  })
  .refine((d) => d.birth_year_from <= d.birth_year_till, {
    path: ["birth_year_till"],
    message: "Darf nicht vor „Jahrgang von“ liegen",
  })
  .refine((d) => d.ttr_from <= d.ttr_until, { path: ["ttr_until"], message: "Muss mindestens „TTR von“ sein" });

export type DivisionFormValues = z.infer<typeof divisionSchema>;

export function formValuesOf(division?: Division): DivisionFormValues {
  const today = new Date();
  return {
    name: division?.name ?? "",
    division_type: (division?.division_type as DivisionFormValues["division_type"]) ?? "single",
    gender: (division?.gender as DivisionFormValues["gender"]) ?? "men",
    birth_year_from: division?.birth_year_from ?? 1900,
    birth_year_till: division?.birth_year_till ?? currentYear,
    ttr_from: division?.ttr_from ?? 0,
    ttr_until: division?.ttr_until ?? 9999,
    date: division?.date?.slice(0, 10) ?? today.toISOString().slice(0, 10),
    time: division?.time ?? "10:00",
    start_money: division?.start_money ?? 0,
    late_registration_fee: division?.late_registration_fee ?? 0,
    win_sets: String(division?.win_sets ?? 3) as DivisionFormValues["win_sets"],
    winning_points: division?.winning_points ?? 11,
    ko_rounds: division?.ko_rounds ?? 0,
    play_out_third_place: division?.play_out_third_place ?? false,
    play_out_all_ko_places: division?.play_out_all_ko_places ?? false,
    ko_troust_round: division?.ko_troust_round ?? false,
    system: (division?.system as DivisionFormValues["system"]) ?? "groups_ko",
    final_rematch: division?.final_rematch ?? false,
    match_minutes: division?.match_minutes ?? null,
    team_system: (division?.team_system as DivisionFormValues["team_system"]) ?? "bundessystem",
    play_all: division?.play_all ?? false,
  };
}

export function toDivision(values: DivisionFormValues): Division_Deserialize {
  return {
    ...values,
    win_sets: Number(values.win_sets),
    date: new Date(values.date).toISOString(),
    team_system: values.division_type === "team" ? values.team_system : null,
  };
}
