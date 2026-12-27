import { toast } from "sonner";
import { commands } from "@/bindings";
import type { MatchDetails } from "@/types/db";
import { errorMessage } from "@/utils/errorMessage";
import {
  type AnnouncementSettings,
  announcementSettingsKey,
  downloadedVoice,
  parseAnnouncementSettings,
  tempos,
} from "./announcementSettings";
import { decodeWav, orStop, pause, playGong, playRecording, speakPhrase } from "./audio";
import { callPhrases } from "./callText";
import { germanVoices, loadedVoices, pickVoice } from "./voices";

const phrasePauseMs = 250;
const repeatPauseMs = 1000;
const longestLookupMs = 3000;

type Speaker = (signal: AbortSignal) => Promise<void>;

function systemSpeaker(phrases: string[], voice: SpeechSynthesisVoice, rate: number): Speaker {
  return async (signal) => {
    for (const phrase of phrases) {
      await speakPhrase(phrase, { voice, rate }, signal);
      await pause(phrasePauseMs, signal);
    }
  };
}

async function downloadedSpeaker(phrases: string[], rate: number): Promise<Speaker> {
  const recording = decodeWav(await commands.speak(phrases, rate));
  return (signal) => playRecording(recording, signal);
}

/** The downloaded voice where it is chosen or the system has no German one; the system's voice if that fails. */
async function speakerFor(phrases: string[], { voice: chosen, tempo }: AnnouncementSettings): Promise<Speaker> {
  const { rate } = tempos[tempo];
  if (chosen !== downloadedVoice) {
    const voices = await loadedVoices();
    const voice = pickVoice(voices, chosen);
    if (voice && germanVoices(voices).length > 0) return systemSpeaker(phrases, voice, rate);
  }
  try {
    return await downloadedSpeaker(phrases, rate);
  } catch (error) {
    const voice = pickVoice(await loadedVoices(), chosen);
    if (!voice) throw error;
    if (chosen === downloadedVoice || (await commands.getDownloadedVoice()).installed) {
      toast.warning(`Die Stimme des Betriebssystems springt ein. ${errorMessage(error)}`, { id: "announcement" });
    }
    return systemSpeaker(phrases, voice, rate);
  }
}

async function perform(phrases: string[], signal: AbortSignal) {
  const settings = parseAnnouncementSettings(localStorage.getItem(announcementSettingsKey));
  const speaker = orStop(speakerFor(phrases, settings), signal);
  // The downloaded voice takes a moment, which the gong covers. Without a sound card the gong fails, the call goes on.
  // Waits for the gong in any case: a call that fails must not let the next gong start into it.
  await Promise.allSettled([speaker, settings.gong && playGong(signal)]);
  signal.throwIfAborted();
  const speak = await speaker;
  await speak(signal);
  if (!settings.twice) return;
  await pause(repeatPauseMs, signal);
  await speak(signal);
}

let queue = Promise.resolve();
let stopping = new AbortController();
let sample = new AbortController();

/** Calls wait for each other, so that „Freie Tische füllen“ does not mix gongs and names. Rejects if nothing can speak. */
function enqueue(
  phrases: string[],
  { signal }: AbortController,
  isCurrent: (signal: AbortSignal) => Promise<boolean> = async () => true,
) {
  const call = queue
    .then(async () => {
      if (!signal.aborted && (await isCurrent(signal)) && !signal.aborted) await perform(phrases, signal);
    })
    .catch((error: unknown) => {
      if (!signal.aborted) throw error;
    });
  queue = call.catch(() => {});
  return call;
}

/** False once the match was taken back, moved or finished while its call was waiting. */
async function stillAt(matchId: number, table: string, signal: AbortSignal) {
  try {
    // In the network mode the main computer may not answer; better one call too many than silence.
    const found = await Promise.race([commands.getMatch(matchId), pause(longestLookupMs, signal)]);
    return !found || (found.match.table_name === table && !found.match.done);
  } catch (error) {
    // Deleted while it waited, e.g. with its group.
    return !(typeof error === "object" && error !== null && "kind" in error && error.kind === "NotFound");
  }
}

/** Reads the call out, e.g. over the hall's loudspeakers, and says on the screen if that failed. */
export function announce(m: MatchDetails, table: string) {
  enqueue(callPhrases(m, table), stopping, (signal) => stillAt(m.match.id, table, signal)).catch((error: unknown) =>
    // One message, however many calls fail.
    toast.error(`Ansage fehlgeschlagen: ${errorMessage(error)}`, { id: "announcement" }),
  );
}

/** Waits its turn behind the calls, but ends at once when stopped. */
export async function announceSample() {
  const { signal } = sample;
  try {
    await orStop(enqueue(["Tisch 4", "Timo Boll", "gegen Dang Qiu", "Herren A"], sample), signal);
  } catch (error) {
    if (!signal.aborted) throw error;
  }
}

/** Leaves the calls from the hall alone. */
export function stopSample() {
  sample.abort();
  sample = new AbortController();
}

/** Silences the call that is being read out and drops those that wait. */
export function stopAnnouncements() {
  stopping.abort();
  stopping = new AbortController();
  stopSample();
}
