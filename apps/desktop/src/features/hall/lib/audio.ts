export const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Plays what `schedule` sets up. Ends by the clock, so that a computer without sound output does not hang. */
async function play(seconds: number, schedule: (context: AudioContext) => void) {
  const context = new AudioContext();
  try {
    void context.resume().catch(() => {});
    schedule(context);
    await pause(seconds * 1000);
  } finally {
    void context.close().catch(() => {});
  }
}

const gongTones = [
  { frequency: 659, start: 0 },
  { frequency: 523, start: 0.45 },
];
const toneSeconds = 1.2;

export const playGong = () =>
  play(gongTones[1].start + toneSeconds, (context) => {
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

export const decodeWav = (bytes: number[]) =>
  new OfflineAudioContext(1, 1, 44_100).decodeAudioData(new Uint8Array(bytes).buffer);

export const playRecording = (recording: AudioBuffer) =>
  play(recording.duration, (context) => {
    const source = new AudioBufferSourceNode(context, { buffer: recording });
    source.connect(context.destination);
    source.start();
  });

/** Some speech engines never report the end; the next call must not wait for them forever. */
const longestPhraseMs = 20_000;

export function speakPhrase(text: string, { voice, rate }: { voice: SpeechSynthesisVoice | undefined; rate: number }) {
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
