import { Match, MatchSet } from "@/types/db";
import { invokeWithErrorHandling } from "./invoke";
import { MatchStats } from "@/utils/matchUtils";
import { removeMatchFromTable } from "./match";

export async function createSet(set: MatchSet): Promise<void> {
  await invokeWithErrorHandling("create_set", { set: set });
}

export const saveMatchStats = async (match: Match, matchStats: MatchStats) => {
  const promises = [];
  for (let i = 0; i < 5; i++) {
    if (matchStats.player1_scores[i] === undefined && matchStats.player2_scores[i] === undefined) break;
    promises.push(
      createSet({
        match_id: Number(match.id),
        set_number: i + 1,
        player1_score: matchStats.player1_scores[i],
        player2_score: matchStats.player2_scores[i],
      }),
    );
  }
  promises.push(removeMatchFromTable(match));
  await Promise.all(promises);
};
