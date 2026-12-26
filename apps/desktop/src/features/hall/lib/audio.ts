export const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const gongTones = [
  { frequency: 659, start: 0 },
  { frequency: 523, start: 0.45 },
];
const toneSeconds = 1.2;

/** Two falling tones. Resolves by the clock, so that a computer without sound output still gets its call. */
export async function playGong() {
  const context = new AudioContext();
  void context.resume().catch(() => {});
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
  await pause((gongTones[1].start + toneSeconds) * 1000);
  void context.close().catch(() => {});
}

/** Some speech engines never report the end; the next call must not wait for them forever. */
const longestPhraseMs = 20_000;

export function speak(text: string, { voice, rate }: { voice: SpeechSynthesisVoice | undefined; rate: number }) {
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = voice?.lang ?? "de-DE";
  utterance.voice = voice ?? null;
  utterance.rate = rate;
  return new Promise<void>((resolve) => {
    // The timer also keeps the utterance alive: Chromium drops `end` once it is garbage collected.
    const timer = setTimeout(() => {
      utterance.removeEventListener("end", done);
      speechSynthesis.cancel();
      resolve();
    }, longestPhraseMs);
    const done = () => {
      clearTimeout(timer);
      resolve();
    };
    utterance.addEventListener("end", done);
    utterance.addEventListener("error", done);
    speechSynthesis.speak(utterance);
  });
}
