export const settingsTabs = [
  { to: "/settings", label: "Turnier", keywords: ["Name", "Ort", "Anzahl Tische"] },
  {
    to: "/settings/live",
    label: "Live",
    keywords: ["Internet", "Live-Ergebnisse", "Übertragung", "QR-Code", "Aushang", "PIN-Zettel", "Server"],
  },
  {
    to: "/settings/print",
    label: "Drucken",
    keywords: ["Drucker", "Schiedsrichterzettel", "Zettelformat", "Vorschau"],
  },
  { to: "/settings/announcements", label: "Ansagen", keywords: ["Stimme", "Gong", "Lautsprecher", "Aufrufe"] },
  {
    to: "/settings/computer",
    label: "Dieser Rechner",
    keywords: [
      "Netzbetrieb",
      "Hauptrechner",
      "verbinden",
      "Aussehen",
      "Dunkel",
      "Seiten in der Leiste",
      "Updates",
      "Version",
    ],
  },
  {
    to: "/settings/data",
    label: "Daten",
    keywords: ["Sicherung", "Backup", "Wiederherstellen", "Nächstes Turnier", "Alles löschen"],
  },
] as const;
