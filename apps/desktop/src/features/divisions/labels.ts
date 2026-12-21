export const divisionTypes = { single: "Einzel", double: "Doppel", mixed: "Mixed", team: "Mannschaft" } as const;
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
