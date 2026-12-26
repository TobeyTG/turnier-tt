import type { MatchDetails } from "@/types/db";
import { announcementSettingsKey, parseAnnouncementSettings, tempos } from "./announcementSettings";
import { pause, playGong, speak } from "./audio";
import { callPhrases } from "./callText";
import { pickVoice } from "./voices";

export const canAnnounce = typeof window !== "undefined" && "speechSynthesis" in window;

const phrasePauseMs = 250;
const repeatPauseMs = 1000;

async function perform(phrases: string[]) {
  const {
    voice: chosen,
    tempo,
    gong,
    twice,
  } = parseAnnouncementSettings(localStorage.getItem(announcementSettingsKey));
  const voices = speechSynthesis.getVoices();
  const voice = pickVoice(voices, chosen);
  if (voices.length > 0 && !voice) return;
  if (gong) await playGong().catch(() => {});
  for (let round = 0; round < (twice ? 2 : 1); round++) {
    if (round > 0) await pause(repeatPauseMs);
    for (const phrase of phrases) {
      await speak(phrase, { voice, rate: tempos[tempo].rate });
      await pause(phrasePauseMs);
    }
  }
}

let queue = Promise.resolve();

/** Calls wait for each other, so that „Freie Tische füllen“ does not mix gongs and names. */
function enqueue(phrases: string[]) {
  if (!canAnnounce) return queue;
  queue = queue.then(() => perform(phrases)).catch(() => {});
  return queue;
}

/** Reads the call out, e.g. over the hall's loudspeakers. */
export const announce = (m: MatchDetails, table: string) => enqueue(callPhrases(m, table));

export const announceSample = () => enqueue(["Tisch 4", "Timo Boll", "gegen Dang Qiu", "Herren A"]);
