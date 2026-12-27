/** Rejects when `signal` aborts, as everything here does. */
export const pause = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const stop = () => {
      clearTimeout(timer);
      reject(signal.reason as Error);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", stop);
      resolve();
    }, ms);
    signal.addEventListener("abort", stop, { once: true });
  });

/** What `work` gives, unless `signal` aborts first; the work itself goes on unheard. */
export function orStop<T>(work: Promise<T>, signal: AbortSignal) {
  const stopped = new Promise<never>((_, reject) => {
    signal.throwIfAborted();
    signal.addEventListener("abort", () => reject(signal.reason as Error), { once: true });
  });
  return Promise.race([work, stopped]);
}

const longestStartMs = 2000;

/** Plays what `schedule` sets up. Ends by the clock, so that a computer without sound output does not hang. */
async function play(seconds: number, signal: AbortSignal, schedule: (context: AudioContext) => void) {
  const context = new AudioContext();
  try {
    // Without a loudspeaker, or on Linux without GStreamer's plugins, it never starts.
    await Promise.race([context.resume().catch(() => {}), pause(longestStartMs, signal)]);
    if (context.state !== "running")
      throw new Error(
        "Der Ton lässt sich nicht abspielen. Prüfe den Lautsprecher, unter Linux auch, ob gst-plugins-good installiert ist.",
      );
    schedule(context);
    await pause(seconds * 1000, signal);
  } finally {
    void context.close().catch(() => {});
  }
}

const gongTones = [
  { frequency: 659, start: 0 },
  { frequency: 523, start: 0.45 },
];
const toneSeconds = 1.2;

export const playGong = (signal: AbortSignal) =>
  play(gongTones[1].start + toneSeconds, signal, (context) => {
    for (const { frequency, start } of gongTones) {
      const from = context.currentTime + start;
      const tone = new OscillatorNode(context, { frequency });
      const volume = new GainNode(context, { gain: 0 });
      volume.gain.setValueAtTime(0, from);
      volume.gain.linearRampToValueAtTime(0.5, from + 0.01);
      volume.gain.exponentialRampToValueAtTime(0.001, from + toneSeconds);
      tone.connect(volume).connect(context.destination);
      tone.start(from);
      tone.stop(from + toneSeconds);
    }
  });

/** The sound in our own WAV files (16 bits, one channel). `decodeAudioData` would need a media library on Linux. */
export function decodeWav(bytes: number[]) {
  const file = new DataView(new Uint8Array(bytes).buffer);
  const header = 44;
  const samples = Float32Array.from(
    { length: (file.byteLength - header) / 2 },
    (_, i) => file.getInt16(header + 2 * i, true) / 32_768,
  );
  const recording = new AudioBuffer({ length: samples.length, sampleRate: file.getUint32(24, true) });
  recording.copyToChannel(samples, 0);
  return recording;
}

/** Bluetooth loudspeakers start late; the last word must not be cut off. */
const outputDelaySeconds = 0.5;

export const playRecording = (recording: AudioBuffer, signal: AbortSignal) =>
  play(recording.duration + outputDelaySeconds, signal, (context) => {
    const source = new AudioBufferSourceNode(context, { buffer: recording });
    source.connect(context.destination);
    source.start();
  });

/** Some speech engines never report the end; the next phrase must not wait for them long. */
const longestPhraseMs = (text: string, rate: number) => (3000 + 150 * text.length) / rate;

/** Chromium drops the `end` of an utterance nobody refers to any more. */
const speaking = new Set<SpeechSynthesisUtterance>();

export async function speakPhrase(
  text: string,
  { voice, rate }: { voice: SpeechSynthesisVoice; rate: number },
  signal: AbortSignal,
) {
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = voice.lang;
  utterance.voice = voice;
  utterance.rate = rate;
  const ended = new Promise<"ended">((resolve, reject) => {
    utterance.addEventListener("end", () => resolve("ended"));
    utterance.addEventListener("error", ({ error }) =>
      reject(new Error(`Die Stimme des Betriebssystems konnte nicht sprechen (${error}).`)),
    );
  });
  speaking.add(utterance);
  try {
    speechSynthesis.speak(utterance);
    if ((await Promise.race([ended, pause(longestPhraseMs(text, rate), signal)])) !== "ended") speechSynthesis.cancel();
  } catch (error) {
    speechSynthesis.cancel();
    throw error;
  } finally {
    speaking.delete(utterance);
  }
}
