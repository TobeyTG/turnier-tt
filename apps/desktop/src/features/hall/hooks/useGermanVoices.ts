import { useEffect, useState } from "react";
import { germanVoices, systemSpeaks, systemVoices } from "../lib/voices";

/** The system hands out its voices late, and again when one is installed. */
export function useGermanVoices() {
  const [voices, setVoices] = useState(() => germanVoices(systemVoices()));
  useEffect(() => {
    if (!systemSpeaks) return;
    const refresh = () => setVoices(germanVoices(systemVoices()));
    refresh();
    // WebKit's speechSynthesis is not always an EventTarget.
    speechSynthesis.addEventListener?.("voiceschanged", refresh);
    return () => speechSynthesis.removeEventListener?.("voiceschanged", refresh);
  }, []);
  return voices;
}
