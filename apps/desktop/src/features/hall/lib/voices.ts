/** False on many Linux systems, whose web view has no speech output. */
export const systemSpeaks = typeof window !== "undefined" && "speechSynthesis" in window;

export const systemVoices = () => (systemSpeaks ? speechSynthesis.getVoices() : []);

// Chromium starts to load its voices only when first asked, and answers with none until then.
systemVoices();

const longestLoadMs = 2000;

export async function loadedVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!systemSpeaks) return [];
  for (let waited = 0; systemVoices().length === 0 && waited < longestLoadMs; waited += 100) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return systemVoices();
}

const isGerman = (voice: SpeechSynthesisVoice) => voice.lang.toLowerCase().startsWith("de");

/** Online voices would send the players' names to a server, so only voices on this computer count. */
export const germanVoices = (voices: SpeechSynthesisVoice[]) => voices.filter((v) => v.localService && isGerman(v));

/** The chosen voice, or the best German one while it is not chosen or no longer installed. */
export function pickVoice(voices: SpeechSynthesisVoice[], chosen: string | null) {
  const german = germanVoices(voices);
  return (
    german.find((v) => v.voiceURI === chosen) ??
    german.find((v) => v.default) ??
    german[0] ??
    voices.find((v) => v.localService)
  );
}
