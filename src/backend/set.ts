import { commands, MatchSet_Deserialize } from "@/bindings";
import { Match } from "@/types/db";
import { MatchStats } from "@/utils/matchUtils";

export async function createSet(set: MatchSet_Deserialize): Promise<void> {
  await commands.createSet(set);
}

export async function deleteAllSetsByMatchId(matchId: number): Promise<void> {
  await commands.deleteAllSetsByMatchId(matchId);
}

export const saveMatchStats = async (match: Match, matchStats: MatchStats, done: boolean) => {
  if (done) await deleteAllSetsByMatchId(match.id);
  if (matchStats.won === false) {
    throw new Error("Spiel wurde falsch eingetragen");
  }
  const promises = [];
  for (let i = 0; i < 5; i++) {
    if (matchStats.player1_scores[i] === 0 && matchStats.player2_scores[i] === 0) break;
    promises.push(
      createSet({
        match_id: match.id,
        set_number: i + 1,
        player1_score: matchStats.player1_scores[i],
        player2_score: matchStats.player2_scores[i],
      }),
    );
  }
  await Promise.all(promises);
};
