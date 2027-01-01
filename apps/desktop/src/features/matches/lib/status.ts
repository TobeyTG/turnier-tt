import { groupLabel, playerName } from "@/utils/format";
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

/** Group name, `Viertelfinale`, `Spiel um Platz 3` or a placement round like `Platz 5+ · Runde 1`. */
export function stageLabel(m: MatchDetails): string {
  if (m.group) return groupLabel(m.group.name);
  if (m.match.match_type === "cup") return `Cup · Runde ${m.match.round ?? "?"}`;
  if (m.match.bracket === "losers") return `Verliererrunde · Runde ${m.match.round ?? "?"}`;
  if (m.match.bracket === "final") return "Finale";
  if (m.match.bracket === "rematch") return "Finale, Rückspiel";
  const place = m.match.place ?? (m.match.third_place ? 3 : 1);
  if (place === 1) {
    const doubleKo = m.division?.system === "double_ko";
    const round = m.match.round !== null && m.ko_rounds ? roundLabel(m.match.round, m.ko_rounds) : undefined;
    if (round && !round.startsWith("Runde") && !doubleKo) return round;
    return `${doubleKo ? "Hauptrunde" : "KO"} · ${round ?? `Runde ${m.match.round ?? "?"}`}`;
  }
  return m.match.parent_match_id === null
    ? `Spiel um Platz ${place}`
    : `Platz ${place}+ · Runde ${m.match.round ?? "?"}`;
}

/** The brackets of a KO in the order they are read: rounds count anew in each of them. */
function bracketOrder({ match }: MatchDetails) {
  if (match.bracket) return { losers: 2, final: 4, rematch: 5 }[match.bracket] ?? 2;
  return (match.place ?? (match.third_place ? 3 : 1)) === 1 ? 1 : 3;
}

/** Sorts groups by name, then the KO by bracket and round, so the names of the rounds do not end up in alphabetical order. */
export const stageOrder = (m: MatchDetails) =>
  m.group ? `0 ${groupLabel(m.group.name)}` : `${bracketOrder(m)} ${m.match.round ?? 0} ${stageLabel(m)}`;

/** Singles with first names: two matches can look alike by last names. */
export const matchName = (m: MatchDetails) =>
  m.player1 || m.player2
    ? `${playerName(m.player1, m.partner1)} – ${playerName(m.player2, m.partner2)}`
    : "steht noch nicht fest";

export const matchDragData = (m: MatchDetails) => ({
  label: matchName(m),
  detail: [m.division?.name, stageLabel(m)].filter(Boolean).join(" · "),
});

export const matchSearchText = (m: MatchDetails) =>
  [m.player1, m.partner1, m.player2, m.partner2]
    .map((p) => (p ? `${p.first_name} ${p.last_name} ${p.club ?? ""}` : ""))
    .concat(m.division?.name ?? "", stageLabel(m), m.match.match_type === "ko" ? "KO" : "", String(m.match.id))
    .join(" ");
