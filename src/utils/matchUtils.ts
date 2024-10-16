import { MatchSet } from "@/types/db";

export interface MatchStats {
  player1_scores: number[];
  player2_scores: number[];
  won: boolean;
  winner: "player1" | "player2" | null;
}

export const initialMatchStats: MatchStats = {
  player1_scores: Array(5).fill(0),
  player2_scores: Array(5).fill(0),
  won: false,
  winner: null,
};

export const parseIndividualScore = (score: number): [number, number] => {
  if (score > 0 && score < 10) return [11, score];
  if (score < 0 && score > -10) return [Math.abs(score), 11];
  if (score === 10) return [12, 10];
  if (score === -10) return [10, 12];
  if (score > 10) return [score + 2, score];
  if (score < -10) return [Math.abs(score), Math.abs(score) + 2];
  return [0, 0];
};

export const parseScoreInput = (scoreInput: string): MatchStats => {
  const scores = scoreInput.split(",").map((score) => parseInt(score.trim(), 10));
  let player1Wins = 0;
  let player2Wins = 0;
  const player1_scores: number[] = [];
  const player2_scores: number[] = [];

  scores.forEach((score) => {
    if (player1Wins >= 3 || player2Wins >= 3) return;
    const [p1, p2] = parseIndividualScore(score);
    player1_scores.push(p1);
    player2_scores.push(p2);
    if (p1 > p2) player1Wins++;
    else player2Wins++;
  });

  padScores(player1_scores, player2_scores);

  const won = player1Wins >= 3 || player2Wins >= 3;
  const winner = player1Wins >= 3 ? "player1" : player2Wins >= 3 ? "player2" : null;

  return { player1_scores, player2_scores, won, winner };
};

const padScores = (p1Scores: number[], p2Scores: number[]) => {
  while (p1Scores.length < 5) {
    p1Scores.push(0);
    p2Scores.push(0);
  }
};

export const calculateEndScore = (matchSets: MatchSet[]): [number, number] => {
  return matchSets.reduce(
    ([p1Score, p2Score], set) => [
      p1Score + (set.player1_score > set.player2_score ? 1 : 0),
      p2Score + (set.player2_score > set.player1_score ? 1 : 0),
    ],
    [0, 0],
  );
};

export const generateMatchStats = (matchSets: MatchSet[]): MatchStats => {
  let player1Wins = 0;
  let player2Wins = 0;
  const player1_scores: number[] = [];
  const player2_scores: number[] = [];

  matchSets.forEach((set) => {
    player1_scores.push(set.player1_score);
    player2_scores.push(set.player2_score);
    if (set.player1_score > set.player2_score) player1Wins++;
    else player2Wins++;
  });

  padScores(player1_scores, player2_scores);

  const won = player1Wins >= 3 || player2Wins >= 3;
  const winner = player1Wins >= 3 ? "player1" : player2Wins >= 3 ? "player2" : null;

  return { player1_scores, player2_scores, won, winner };
};

export const generateInputStringFromMatchStats = ({ player1_scores, player2_scores }: MatchStats): string => {
  return player1_scores
    .map((p1Score, index) => {
      const p2Score = player2_scores[index];
      return p1Score === 0 && p2Score === 0 ? null : p1Score < p2Score ? `-${p1Score}` : `${p2Score}`;
    })
    .filter(Boolean)
    .join(",");
};
