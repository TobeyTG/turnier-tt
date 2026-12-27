import { z } from "zod";
import type { Player } from "@/types/db";
import { currentYear, intIn, text } from "@/utils/validation";

export const playerSchema = z.object({
  first_name: text(50).min(2, "Mindestens 2 Zeichen"),
  last_name: text(50).min(2, "Mindestens 2 Zeichen"),
  club: text(80),
  pronunciation: text(100),
  birth_year: intIn(1900, currentYear, "ein Jahr"),
  ttr: intIn(0, 3500, "einen TTR-Wert"),
  gender: z.enum(["men", "woman"]),
  division_ids: z.array(z.number()),
});

export type PlayerFormValues = z.infer<typeof playerSchema>;

export function formValuesOf(player: Player | undefined, divisionIds: number[]): PlayerFormValues {
  return {
    first_name: player?.first_name ?? "",
    last_name: player?.last_name ?? "",
    club: player?.club ?? "",
    pronunciation: player?.pronunciation ?? "",
    birth_year: player?.birth_year ?? 2000,
    ttr: player?.ttr ?? 0,
    gender: player?.gender === "woman" ? "woman" : "men",
    division_ids: divisionIds,
  };
}

/** Empty optional fields are stored as none. */
export const playerOf = (values: Omit<PlayerFormValues, "division_ids">) => ({
  ...values,
  club: values.club || null,
  pronunciation: values.pronunciation || null,
});
