import { z } from "zod";
import type { Player } from "@/types/db";

export const playerSchema = z.object({
  first_name: z.string().trim().min(2, "Mindestens 2 Zeichen"),
  last_name: z.string().trim().min(2, "Mindestens 2 Zeichen"),
  club: z.string().trim(),
  birth_year: z.number({ error: "Bitte ein Jahr eingeben" }).int().min(1900).max(2100),
  ttr: z.number({ error: "Bitte einen TTR-Wert eingeben" }).int().nonnegative(),
  gender: z.enum(["men", "woman"]),
  division_ids: z.array(z.number()),
});

export type PlayerFormValues = z.infer<typeof playerSchema>;

export function formValuesOf(player: Player | undefined, divisionIds: number[]): PlayerFormValues {
  return {
    first_name: player?.first_name ?? "",
    last_name: player?.last_name ?? "",
    club: player?.club ?? "",
    birth_year: player?.birth_year ?? 2000,
    ttr: player?.ttr ?? 0,
    gender: player?.gender === "woman" ? "woman" : "men",
    division_ids: divisionIds,
  };
}
