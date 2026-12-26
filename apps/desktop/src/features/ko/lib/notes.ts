import { playersOf } from "@/features/hall/lib/fillTables";
import { matchMinutes } from "@/features/schedule/lib/forecast";
import type { MatchDetails } from "@/types/db";

const startOf = (m: MatchDetails) => new Date(m.match.planned_at!).getTime();
const minutes = (m: MatchDetails) => (m.division ? matchMinutes(m.division, m.match.match_type === "ko") : 20);

/** Whether the two overlap in the Zeitplan and share a player. */
function overlap(a: MatchDetails, b: MatchDetails) {
  if (a.match.id === b.match.id || !a.match.planned_at || !b.match.planned_at) return false;
  const [first, second] = startOf(a) <= startOf(b) ? [a, b] : [b, a];
  if (startOf(second) >= startOf(first) + minutes(first) * 60_000) return false;
  const players = new Set(playersOf(a));
  return playersOf(b).some((id) => players.has(id));
}

/**
 * What speaks against a first-round pairing, though it is allowed: the same club, the same
 * Vorrunde group (`groups` by player id), or a player who is planned elsewhere at that time.
 */
export function pairingNotes(
  match: MatchDetails,
  groups: ReadonlyMap<number, string | null>,
  open: MatchDetails[],
): string[] {
  const { player1, player2, partner1, partner2 } = match;
  const clash = "Zeitplan überschneidet sich";
  if (!player1 || !player2) {
    // After a bye, the first match is the one in the next round.
    const next = open.find((m) => m.match.id === match.match.parent_match_id);
    return next && open.some((other) => overlap(next, other)) ? [clash] : [];
  }
  const clubs = new Set([player1.club, partner1?.club].filter(Boolean));
  const group = groups.get(player1.id);
  return [
    [player2.club, partner2?.club].some((club) => club && clubs.has(club)) && "gleicher Verein",
    group && group === groups.get(player2.id) && "gleiche Gruppe",
    open.some((other) => overlap(match, other)) && clash,
  ].filter((note) => typeof note === "string" && note !== "") as string[];
}
