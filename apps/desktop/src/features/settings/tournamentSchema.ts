import { z } from "zod";
import { intIn, text } from "@/utils/validation";

export const DEFAULT_LIVE_HOST = "turnier-tt-live.tobeytg.de";

export const tournamentSchema = z.object({
  name: text(80),
  place: text(80),
  table_number: intIn(1, 200, "die Anzahl Tische"),
  print_on_shout: z.boolean(),
  printer: z.string(),
  sync_data: z.boolean(),
  sync_token: z.string().trim().max(200, "Höchstens 200 Zeichen"),
  live_url: z
    .string()
    .trim()
    .refine((url) => url === "" || /^https?:\/\/[^\s/]+/.test(url), "Eine Adresse wie https://live.meinverein.de"),
  self_scoring: z.boolean(),
});
export type TournamentValues = z.infer<typeof tournamentSchema>;
