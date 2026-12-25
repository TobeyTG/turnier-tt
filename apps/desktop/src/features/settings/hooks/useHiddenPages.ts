import { useStored } from "@/hooks/useStored";
import type { HideablePage } from "../lib/pages";

export function useHiddenPages() {
  const [stored, setStored] = useStored("hidden-pages");
  const hidden = new Set<string>(stored ? (JSON.parse(stored) as string[]) : []);
  const toggle = (page: HideablePage, hide: boolean) => {
    if (hide) hidden.add(page);
    else hidden.delete(page);
    setStored(hidden.size ? JSON.stringify([...hidden]) : null);
  };
  return [hidden, toggle] as const;
}
