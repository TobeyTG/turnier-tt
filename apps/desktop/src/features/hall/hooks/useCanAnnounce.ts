import { useQuery } from "@tanstack/react-query";
import { downloadedVoiceQuery } from "@/queries";
import { systemSpeaks } from "../lib/voices";

export function useCanAnnounce() {
  const { data: voice } = useQuery(downloadedVoiceQuery);
  return systemSpeaks || !!voice?.installed;
}
