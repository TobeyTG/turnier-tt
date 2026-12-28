/** What the user should know before the app installs the update and restarts. */
export function beforeInstalling(runningMatches: number, severalComputers: boolean) {
  const text = ["Turnier-TT legt eine Sicherung an, installiert das Update und startet neu. Alle Ergebnisse bleiben."];
  if (runningMatches > 0) {
    const now = runningMatches === 1 ? "läuft ein Spiel" : `laufen ${runningMatches} Spiele`;
    text.unshift(`Gerade ${now}. Installiere das Update besser nach dem Turnier.`);
  }
  if (severalComputers)
    text.push("Aktualisiere danach auch die anderen Rechner. Mit verschiedenen Versionen funktioniert manches nicht.");
  return text.join(" ");
}
