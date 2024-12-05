import { Match, MatchSet } from "@/types/db";
import { invokeWithErrorHandling } from "./invoke";
import { MatchStats } from "@/utils/matchUtils";

export async function createSet(set: MatchSet): Promise<void> {
  await invokeWithErrorHandling("create_set", { set: set });
}

export async function deleteAllSetsByMatchId(matchId: number): Promise<void> {
  await invokeWithErrorHandling("delete_all_sets_by_match_id", { matchId });
}

export const saveMatchStats = async (match: Match, matchStats: MatchStats, done: boolean) => {
  if (done) await deleteAllSetsByMatchId(Number(match.id));
  const promises = [];
  if (matchStats.won === false) {
    throw new Error("Spiel wurde falsch eingetragen");
  }
  for (let i = 0; i < 5; i++) {
    if (matchStats.player1_scores[i] === 0 && matchStats.player2_scores[i] === 0) break;
    promises.push(
      createSet({
        match_id: Number(match.id),
        set_number: i + 1,
        player1_score: matchStats.player1_scores[i],
        player2_score: matchStats.player2_scores[i],
      }),
    );
  }
  await Promise.all(promises);
};
