import { useStored } from "@/hooks/useStored";
import { type DisplayConfig, parseDisplays } from "../lib/displays";

/** The displays of this computer; an open one follows every change. */
export function useDisplays() {
  const [stored, store] = useStored("displays");
  const displays = parseDisplays(stored);
  const save = (next: DisplayConfig[]) => store(JSON.stringify(next));
  return {
    displays,
    add: (display: DisplayConfig) => save([...displays, display]),
    update: (id: string, change: Partial<DisplayConfig>) =>
      save(displays.map((d) => (d.id === id ? { ...d, ...change } : d))),
    remove: (id: string) => save(displays.filter((d) => d.id !== id)),
  };
}
