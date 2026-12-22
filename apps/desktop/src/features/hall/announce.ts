import type { MatchDetails } from "@/types/db";

type Person = { first_name: string; last_name: string } | null;

export const canAnnounce = typeof window !== "undefined" && "speechSynthesis" in window;

const side = (player: Person, partner: Person) =>
  [player, partner]
    .filter((p) => p !== null)
    .map((p) => `${p.first_name} ${p.last_name}`)
    .join(" und ");

export function callText(m: MatchDetails, table: string) {
  return `Tisch ${table}. ${side(m.player1, m.partner1)} gegen ${side(m.player2, m.partner2)}. ${m.division?.name ?? ""}`;
}

/** Reads the call out, e.g. over the hall's loudspeakers. */
export function announce(m: MatchDetails, table: string) {
  if (!canAnnounce) return;
  const utterance = new SpeechSynthesisUtterance(callText(m, table));
  utterance.lang = "de-DE";
  speechSynthesis.speak(utterance);
}
