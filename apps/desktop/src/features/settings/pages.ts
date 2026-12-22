import { useStored } from "@/hooks/useStored";

export const hideablePages = {
  "/hall": "Turnierhalle",
  "/schedule": "Zeitplan",
  "/players": "Spieler",
  "/cash": "Kasse",
  "/divisions": "Spielklassen",
  "/results": "Ergebnisse",
} as const;

export type HideablePage = keyof typeof hideablePages;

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
