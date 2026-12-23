import { useMatches } from "@tanstack/react-router";
import { useLayoutEffect, useSyncExternalStore } from "react";
import { useStored } from "@/hooks/useStored";

export const themeLabels = { system: "Wie das System", light: "Hell", dark: "Dunkel" } as const;
export type Theme = keyof typeof themeLabels;

export function useThemeChoice(): [Theme, (theme: Theme) => void] {
  const [stored, store] = useStored("theme");
  const theme = stored === "light" || stored === "dark" ? stored : "system";
  return [theme, (next) => store(next === "system" ? null : next)];
}

const system = window.matchMedia("(prefers-color-scheme: dark)");
const subscribe = (listener: () => void) => {
  system.addEventListener("change", listener);
  return () => system.removeEventListener("change", listener);
};

/** Puts the theme on the page. Paper and the hall display have windows of their own and stay light. */
export function useApplyTheme() {
  const [theme] = useThemeChoice();
  const systemDark = useSyncExternalStore(subscribe, () => system.matches);
  const inApp = useMatches({ select: (matches) => matches.some((match) => match.routeId === "/_app") });
  const dark = inApp && (theme === "dark" || (theme === "system" && systemDark));
  useLayoutEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);
  return dark ? "dark" : "light";
}
