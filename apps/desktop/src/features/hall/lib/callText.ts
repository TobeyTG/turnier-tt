import type { MatchDetails } from "@/types/db";

type Person = { first_name: string; last_name: string; pronunciation?: string | null } | null;

const spokenName = (p: NonNullable<Person>) => p.pronunciation || `${p.first_name} ${p.last_name}`.trim();

const side = (...people: Person[]) =>
  people
    .filter((p) => p !== null)
    .map(spokenName)
    .join(" und ");

/** The call in phrases, spoken with a pause in between. No full stops: „Tisch 4.“ can be read as an ordinal. */
export function callPhrases(m: MatchDetails, table: string): string[] {
  return [
    `Tisch ${table}`,
    side(m.player1, m.partner1),
    `gegen ${side(m.player2, m.partner2)}`,
    m.division?.name ?? "",
  ].filter(Boolean);
}
