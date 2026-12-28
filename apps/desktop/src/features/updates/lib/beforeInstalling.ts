/** What the user should know before the app installs the update and restarts. */
export function beforeInstalling(runningMatches: number, network: { hosting: boolean; host: unknown }) {
  const text = ["Turnier-TT legt eine Sicherung an, installiert das Update und startet neu. Alle Ergebnisse bleiben."];
  if (runningMatches > 0) {
    const now = runningMatches === 1 ? "läuft ein Spiel" : `laufen ${runningMatches} Spiele`;
    text.unshift(`Gerade ${now}. Installiere das Update besser nach dem Turnier.`);
  }
  if (network.hosting) text.push("Bis Turnier-TT wieder läuft, können die anderen Rechner nichts eintragen.");
  if (network.hosting || network.host !== null)
    text.push("Aktualisiere danach auch die anderen Rechner. Mit verschiedenen Versionen funktioniert manches nicht.");
  return text.join(" ");
}
