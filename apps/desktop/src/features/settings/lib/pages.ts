export const hideablePages = {
  "/hall": "Turnierhalle",
  "/schedule": "Zeitplan",
  "/players": "Spieler",
  "/cash": "Kasse",
  "/divisions": "Spielklassen",
  "/results": "Ergebnisse",
} as const;

export type HideablePage = keyof typeof hideablePages;
