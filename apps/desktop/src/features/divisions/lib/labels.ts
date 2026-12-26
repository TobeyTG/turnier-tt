export const divisionTypes = { single: "Einzel", double: "Doppel", mixed: "Mixed", team: "Mannschaft" } as const;
export const entrantOf = (divisionType: string | null | undefined) =>
  divisionType === "team"
    ? "Die Mannschaft"
    : divisionType === "double" || divisionType === "mixed"
      ? "Das Paar"
      : "Der Spieler";
/** The team systems of the Wettspielordnung (WO E 6), as in `domain::team`. */
export const teamSystems = {
  bundessystem: "Bundessystem, Vierer (2 Doppel, 8 Einzel)",
  werner_scheffler: "Werner-Scheffler, Vierer (2 Doppel, 12 Einzel)",
  paarkreuz: "Sechser-Paarkreuz (3 Doppel, 12 Einzel)",
  braunschweiger: "Braunschweiger System, Dreier/Vierer",
  swaythling: "Modifizierter Swaythling-Cup, Dreier (1 Doppel, 6 Einzel)",
  corbillon: "Corbillon-Cup, Zweier (1 Doppel, 4 Einzel)",
} as const;
export const genders = { men: "männlich", woman: "weiblich", mixed: "gemischt" } as const;
export const winSetsOptions = {
  "3": "3 Gewinnsätze",
  "4": "4 Gewinnsätze",
  "34": "3 (Gruppe) / 4 (KO)",
  "2": "2 Gewinnsätze",
} as const;
export const systems = {
  groups_ko: "Gruppen, dann KO",
  groups: "Nur Gruppen (jeder gegen jeden)",
  ko: "Nur KO",
  double_ko: "Doppel-KO",
  cup: "Cup-System (9–16 Spieler)",
} as const;
export type System = keyof typeof systems;
export const withGroups = (system: string) => system === "groups_ko" || system === "groups";
export const withKo = (system: string) => system === "groups_ko" || system === "ko" || system === "double_ko";
export const phases = { group: "Gruppenphase", ko: "KO-Phase", cup: "Cup-System" } as const;

export function labelOf<T extends Record<string, string>>(labels: T, key: string | null | undefined): string {
  return (key && labels[key as keyof T]) || "–";
}
