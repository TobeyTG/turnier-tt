import { MatchSet } from "@/types/db";

export const calculateEndScore = (matchSets: MatchSet[]): [number, number] =>
  matchSets.reduce(
    ([p1, p2], set) => [
      p1 + Number(set.player1_score > set.player2_score),
      p2 + Number(set.player2_score > set.player1_score),
    ],
    [0, 0],
  );
