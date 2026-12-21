import { groupLabel } from "@/utils/format";
import type { Tone } from "@/components/StatusBadge";
import type { MatchDetails } from "@/types/db";

export function matchStatus({ match }: MatchDetails): { tone: Tone; label: string } {
  if (match.done) return { tone: "muted", label: "beendet" };
  if (match.table_name) return { tone: "primary", label: `läuft · Tisch ${match.table_name}` };
  return { tone: "neutral", label: "offen" };
}

export function setScore(match: MatchDetails): string {
  if (match.sets.length === 0) return "–";
  const won = match.sets.filter((set) => set.player1_score > set.player2_score).length;
  return `${won}:${match.sets.length - won}${match.match.walkover ? " w.o." : ""}`;
}

export function setDetails(match: MatchDetails): string {
  if (match.match.walkover) return "kampflos";
  return match.sets.map((set) => `${set.player1_score}:${set.player2_score}`).join(", ");
}

/** The short click-TT notation of a played match, e.g. `4 -5 9`. */
export function notationOf(match: MatchDetails): string {
  if (match.match.walkover) return "";
  return match.sets
    .map((set) => (set.player1_score > set.player2_score ? `${set.player2_score}` : `-${set.player1_score}`))
    .join(" ");
}

export function roundLabel(round: number, rounds: number): string {
  const fromEnd = rounds - round;
  return ["Finale", "Halbfinale", "Viertelfinale", "Achtelfinale"][fromEnd] ?? `Runde ${round}`;
}

/** Group name, `KO · R2`, `Spiel um Platz 3` or a placement round like `Platz 5+ · R1`. */
export function stageLabel(m: MatchDetails): string {
  if (m.group) return groupLabel(m.group.name);
  if (m.match.match_type === "cup") return `Cup · R${m.match.round ?? "?"}`;
  if (m.match.bracket === "losers") return `Verliererrunde · R${m.match.round ?? "?"}`;
  if (m.match.bracket === "final") return "Finale";
  if (m.match.bracket === "rematch") return "Finale, Rückspiel";
  const place = m.match.place ?? (m.match.third_place ? 3 : 1);
  if (place === 1) return `KO · R${m.match.round ?? "?"}`;
  return m.match.parent_match_id === null ? `Spiel um Platz ${place}` : `Platz ${place}+ · R${m.match.round ?? "?"}`;
}

export const matchSearchText = (m: MatchDetails) =>
  [m.player1, m.partner1, m.player2, m.partner2]
    .map((p) => (p ? `${p.first_name} ${p.last_name} ${p.club ?? ""}` : ""))
    .concat(m.division?.name ?? "", stageLabel(m), String(m.match.id))
    .join(" ");
