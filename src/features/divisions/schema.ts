import { z } from "zod";
import type { Division_Deserialize } from "@/bindings";
import type { Division } from "@/types/db";

export const divisionSchema = z.object({
  name: z.string().trim().min(1, "Bitte einen Namen eingeben"),
  division_type: z.enum(["single", "double", "mixed", "team"]),
  gender: z.enum(["men", "woman", "mixed"]),
  birth_year_from: z.number({ error: "Bitte ein Jahr eingeben" }).int().nonnegative(),
  birth_year_till: z.number({ error: "Bitte ein Jahr eingeben" }).int().nonnegative(),
  ttr_from: z.number({ error: "Bitte einen TTR-Wert eingeben" }).int().nonnegative(),
  ttr_until: z.number({ error: "Bitte einen TTR-Wert eingeben" }).int().nonnegative(),
  date: z.string().min(1, "Bitte ein Datum wählen"),
  time: z.string(),
  start_money: z.number({ error: "Bitte einen Betrag eingeben" }).nonnegative(),
  late_registration_fee: z.number({ error: "Bitte einen Betrag eingeben" }).nonnegative(),
  win_sets: z.enum(["2", "3", "4", "34"]),
  winning_points: z.number({ error: "Bitte eine Zahl eingeben" }).int().positive(),
  ko_rounds: z.number({ error: "Bitte eine Zahl eingeben" }).int().nonnegative(),
  play_out_third_place: z.boolean(),
  play_out_all_ko_places: z.boolean(),
  ko_troust_round: z.boolean(),
});

export type DivisionFormValues = z.infer<typeof divisionSchema>;

export function formValuesOf(division?: Division): DivisionFormValues {
  const today = new Date();
  return {
    name: division?.name ?? "",
    division_type: (division?.division_type as DivisionFormValues["division_type"]) ?? "single",
    gender: (division?.gender as DivisionFormValues["gender"]) ?? "men",
    birth_year_from: division?.birth_year_from ?? 1900,
    birth_year_till: division?.birth_year_till ?? today.getFullYear(),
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
  };
}

export function toDivision(values: DivisionFormValues): Division_Deserialize {
  return { ...values, win_sets: Number(values.win_sets), date: new Date(values.date).toISOString() };
}
