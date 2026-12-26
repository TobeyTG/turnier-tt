/** False on many Linux systems, whose web view has no speech output. */
export const systemSpeaks = typeof window !== "undefined" && "speechSynthesis" in window;

export const systemVoices = () => (systemSpeaks ? speechSynthesis.getVoices() : []);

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
