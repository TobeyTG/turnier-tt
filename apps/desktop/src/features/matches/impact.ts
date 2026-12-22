import type { MatchDetails } from "@/types/db";

/** What deleting these matches costs: results entered and games running at a table. */
export type Impact = { matches: number; played: number; running: number };

export function impactOf(matches: MatchDetails[]): Impact {
  const real = matches.filter((m) => m.player1 && m.player2);
  return {
    matches: real.length,
    played: real.filter((m) => m.match.done).length,
    running: real.filter((m) => !m.match.done && m.match.table_name).length,
  };
}

/** Matches the player (or the pair registered under them) plays in. */
export const involving = (playerId: number) => (m: MatchDetails) =>
  m.player1?.id === playerId || m.player2?.id === playerId;

/** Whether results or running games would be lost, not just matches still to be played. */
export const losesData = ({ played, running }: Impact) => played > 0 || running > 0;

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** One sentence for a confirm dialog; empty when nothing is affected. */
export function impactText({ matches, played, running }: Impact): string {
  if (matches === 0) return "";
  const lost = [
    played > 0 && `${count(played, "Ergebnis geht", "Ergebnisse gehen")} verloren`,
    running > 0 && `${count(running, "laufendes Spiel wird", "laufende Spiele werden")} am Tisch abgebrochen`,
  ].filter(Boolean);
  return `${count(matches, "Spiel wird", "Spiele werden")} gelöscht${lost.length ? `: ${lost.join(", ")}` : ""}.`;
}
