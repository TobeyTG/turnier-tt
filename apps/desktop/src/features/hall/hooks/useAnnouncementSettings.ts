import { useStored } from "@/hooks/useStored";
import {
  announcementSettingsKey,
  type AnnouncementSettings,
  parseAnnouncementSettings,
} from "../lib/announcementSettings";

export function useAnnouncementSettings() {
  const [stored, store] = useStored(announcementSettingsKey);
  const settings = parseAnnouncementSettings(stored);
  const update = (change: Partial<AnnouncementSettings>) => store(JSON.stringify({ ...settings, ...change }));
  return [settings, update] as const;
}
