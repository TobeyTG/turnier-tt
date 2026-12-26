import { commands } from "@/bindings";
import type { MatchDetails } from "@/types/db";
import {
  type AnnouncementSettings,
  announcementSettingsKey,
  downloadedVoice,
  parseAnnouncementSettings,
  tempos,
} from "./announcementSettings";
import { decodeWav, pause, playGong, playRecording, speakPhrase } from "./audio";
import { callPhrases } from "./callText";
import { pickVoice, systemSpeaks, systemVoices } from "./voices";

const phrasePauseMs = 250;
const repeatPauseMs = 1000;

type Speaker = () => Promise<void>;

function systemSpeaker(phrases: string[], { voice: chosen, tempo }: AnnouncementSettings): Speaker {
  return async () => {
    const voices = systemVoices();
    const voice = pickVoice(voices, chosen);
    if (voices.length > 0 && !voice) throw new Error("Auf diesem Rechner ist keine Stimme installiert.");
    for (const phrase of phrases) {
      await speakPhrase(phrase, { voice, rate: tempos[tempo].rate });
      await pause(phrasePauseMs);
    }
  };
}

async function downloadedSpeaker(phrases: string[], { tempo }: AnnouncementSettings): Promise<Speaker> {
  const recording = await decodeWav(await commands.speak(phrases, tempos[tempo].rate));
  return () => playRecording(recording);
}

async function speakerFor(phrases: string[], settings: AnnouncementSettings): Promise<Speaker> {
  if (systemSpeaks && settings.voice !== downloadedVoice) return systemSpeaker(phrases, settings);
  try {
    return await downloadedSpeaker(phrases, settings);
  } catch (error) {
    if (!systemSpeaks) throw error;
    console.error("The system's voice steps in for the downloaded one:", error);
    return systemSpeaker(phrases, settings);
  }
}

async function perform(phrases: string[]) {
  const settings = parseAnnouncementSettings(localStorage.getItem(announcementSettingsKey));
  // The downloaded voice takes a moment, which the gong covers. Without a sound card the gong fails, the call goes on.
  const [speak] = await Promise.all([speakerFor(phrases, settings), settings.gong && playGong().catch(() => {})]);
  await speak();
  if (!settings.twice) return;
  await pause(repeatPauseMs);
  await speak();
}

let queue = Promise.resolve();

/** Calls wait for each other, so that „Freie Tische füllen“ does not mix gongs and names. Rejects if nothing can speak. */
function enqueue(phrases: string[]) {
  const call = queue.then(() => perform(phrases));
  queue = call.catch(() => {});
  return call;
}

/** Reads the call out, e.g. over the hall's loudspeakers. */
export const announce = (m: MatchDetails, table: string) => enqueue(callPhrases(m, table));

export const announceSample = () => enqueue(["Tisch 4", "Timo Boll", "gegen Dang Qiu", "Herren A"]);
