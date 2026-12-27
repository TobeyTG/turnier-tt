import { z } from "zod";

/** Stands for the downloaded voice among the voices of the system. */
export const downloadedVoice = "downloaded";

export const tempos = {
  slower: { label: "Sehr langsam", rate: 0.7 },
  slow: { label: "Langsam", rate: 0.85 },
  normal: { label: "Normal", rate: 1 },
  fast: { label: "Schnell", rate: 1.2 },
} as const;

export type Tempo = keyof typeof tempos;

export const tempoLabels = Object.fromEntries(
  Object.entries(tempos).map(([tempo, { label }]) => [tempo, label]),
) as Record<Tempo, string>;

const schema = z.object({
  /** `voiceURI` of a voice of the system, or `downloadedVoice`; null picks one. */
  voice: z.string().nullable().catch(null),
  tempo: z.enum(Object.keys(tempos) as [Tempo, ...Tempo[]]).catch("normal"),
  gong: z.boolean().catch(true),
  twice: z.boolean().catch(false),
});

export type AnnouncementSettings = z.infer<typeof schema>;

/** Kept per computer (localStorage), since voices and loudspeakers belong to the machine. */
export const announcementSettingsKey = "announcement-settings";

export function parseAnnouncementSettings(stored: string | null): AnnouncementSettings {
  try {
    return schema.parse(JSON.parse(stored ?? "{}"));
  } catch {
    return schema.parse({});
  }
}
