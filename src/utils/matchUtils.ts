import { MatchSet } from "@/types/db";
export interface MatchStats {
  player1_scores: number[];
  player2_scores: number[];
  won: boolean;
  winner: "player1" | "player2" | null;
}

export const initialMatchStats: MatchStats = {
  player1_scores: [0, 0, 0, 0, 0],
  player2_scores: [0, 0, 0, 0, 0],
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
  const player1_scores: number[] = [];
  const player2_scores: number[] = [];
  let player1Wins = 0;
  let player2Wins = 0;

  for (let i = 0; i < scores.length; i++) {
    if (player1Wins >= 3 || player2Wins >= 3) break;

    const [p1, p2] = parseIndividualScore(scores[i]);
    player1_scores.push(p1);
    player2_scores.push(p2);

    if (p1 > p2) {
      player1Wins++;
    } else {
      player2Wins++;
    }
  }

  while (player1_scores.length < 5) {
    player1_scores.push(0);
    player2_scores.push(0);
  }

  const won = player1Wins >= 3 || player2Wins >= 3;
  const winner = player1Wins >= 3 ? "player1" : player2Wins >= 3 ? "player2" : null;

  return {
    player1_scores,
    player2_scores,
    won,
    winner,
  };
};

export const calculateEndScore = (matchSets: MatchSet[]): [number, number] => {
  let player1Score = 0;
  let player2Score = 0;

  for (const set of matchSets) {
    if (set.player1_score > set.player2_score) {
      player1Score++;
    }
    if (set.player2_score > set.player1_score) {
      player2Score++;
    }
  }

  return [player1Score, player2Score];
};
