import { useEffect, useState } from "react";
import { germanVoices } from "../lib/voices";

/** The system hands out its voices late, and again when one is installed. */
export function useGermanVoices() {
  const [voices, setVoices] = useState(() => germanVoices(speechSynthesis.getVoices()));
  useEffect(() => {
    const refresh = () => setVoices(germanVoices(speechSynthesis.getVoices()));
    refresh();
    // WebKit's speechSynthesis is not always an EventTarget.
    speechSynthesis.addEventListener?.("voiceschanged", refresh);
    return () => speechSynthesis.removeEventListener?.("voiceschanged", refresh);
  }, []);
  return voices;
}
