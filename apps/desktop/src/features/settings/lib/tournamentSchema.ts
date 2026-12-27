import { z } from "zod";
import type { Tournament } from "@/types/db";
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

export const textsSchema = tournamentSchema.pick({
  name: true,
  place: true,
  table_number: true,
  live_url: true,
  sync_token: true,
});
export type TournamentTexts = z.infer<typeof textsSchema>;
export type TextName = keyof TournamentTexts;

export const textLabels: Record<TextName, string> = {
  name: "Name",
  place: "Ort",
  table_number: "Tische",
  live_url: "Adresse",
  sync_token: "Zugangsschlüssel",
};

export const textsOf = ({ name, place, table_number, live_url, sync_token }: Tournament): TournamentTexts => ({
  name,
  place,
  table_number,
  // Typed in by hand, it is still the default one.
  live_url: live_url.includes(`//${DEFAULT_LIVE_HOST}`) ? "" : live_url,
  sync_token,
});
