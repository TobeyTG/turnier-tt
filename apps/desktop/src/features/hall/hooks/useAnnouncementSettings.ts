import { useStored } from "@/hooks/useStored";
import {
  announcementSettingsKey,
  type AnnouncementSettings,
  parseAnnouncementSettings,
} from "../lib/announcementSettings";

export function useAnnouncementSettings() {
  const [stored, store] = useStored(announcementSettingsKey);
  const settings = parseAnnouncementSettings(stored);
  // Reads again: an installation that took minutes must not bring back the settings from its start.
  const update = (change: Partial<AnnouncementSettings>) =>
    store(JSON.stringify({ ...parseAnnouncementSettings(localStorage.getItem(announcementSettingsKey)), ...change }));
  return [settings, update] as const;
}
