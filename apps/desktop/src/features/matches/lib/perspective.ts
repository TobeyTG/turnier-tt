import type { MatchDetails } from "@/types/db";

/** The match with this player (or their pair or team) as player 1, so scores read from their side. */
export function seenBy(match: MatchDetails, playerId: number): MatchDetails {
  if (match.player2?.id !== playerId && match.partner2?.id !== playerId) return match;
  return {
    ...match,
    player1: match.player2,
    partner1: match.partner2,
    player2: match.player1,
    partner2: match.partner1,
    sets: match.sets.map((set) => ({
      ...set,
      player1_score: set.player2_score,
      player2_score: set.player1_score,
    })),
  };
}
