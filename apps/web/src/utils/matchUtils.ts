import { GroupType, Match, MatchSet, Player } from "@/types/server";

export interface MatchStats {
  player1_scores: number[];
  player2_scores: number[];
  won: boolean;
  winner: "player1" | "player2" | null;
}

const padScores = (p1Scores: number[], p2Scores: number[]) => {
  while (p1Scores.length < 5) {
    p1Scores.push(0);
    p2Scores.push(0);
  }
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

export const calcuateWinLossRatioGame = (
  matchSets: {
    match: Match;
    player1: Player;
    player2: Player;
    group: GroupType;
    sets: MatchSet[];
  }[],
  playerId: string,
): [number, number] => {
  let wins = 0;
  let losses = 0;

  matchSets.forEach(
    (matchSet: { match: Match; player1: Player; player2: Player; group: GroupType; sets: MatchSet[] }) => {
      const matchStats = generateMatchStats(matchSet.sets);
      if (matchSet.player1.id == playerId) {
        if (matchStats.winner === "player1") {
          wins++;
        } else if (matchStats.winner === "player2") {
          losses++;
        }
      } else if (matchSet.player2.id === playerId) {
        if (matchStats.winner === "player2") {
          wins++;
        } else if (matchStats.winner === "player1") {
          losses++;
        }
      }
    },
  );

  return [wins, losses];
};

export const calcuateWinLossRatioSet = (
  matchSets: {
    match: Match;
    player1: Player;
    player2: Player;
    group: GroupType | null;
    sets: MatchSet[];
  }[],
  playerId: string,
): [number, number] => {
  let setsWon = 0;
  let setsLost = 0;

  matchSets.forEach(
    (matchSet: { match: Match; player1: Player; player2: Player; group: GroupType | null; sets: MatchSet[] }) => {
      const matchStats = generateMatchStats(matchSet.sets);
      if (matchSet.player1.id === playerId) {
        for (let i = 0; i < 5; i++) {
          if (matchStats.player1_scores[i] > matchStats.player2_scores[i]) {
            setsWon++;
          } else if (matchStats.player2_scores[i] > matchStats.player1_scores[i]) {
            setsLost++;
          }
        }
      } else if (matchSet.player2.id === playerId) {
        for (let i = 0; i < 5; i++) {
          if (matchStats.player2_scores[i] > matchStats.player1_scores[i]) {
            setsWon++;
          } else if (matchStats.player1_scores[i] > matchStats.player2_scores[i]) {
            setsLost++;
          }
        }
      }
    },
  );

  return [setsWon, setsLost];
};

export const calcuateWinLossRatioScore = (
  matchSets: {
    match: Match;
    player1: Player;
    player2: Player;
    group: GroupType;
    sets: MatchSet[];
  }[],
  playerId: string,
): [number, number] => {
  let pointsWon = 0;
  let pointsLost = 0;

  matchSets.forEach(
    (matchSet: { match: Match; player1: Player; player2: Player; group: GroupType; sets: MatchSet[] }) => {
      const matchStats = generateMatchStats(matchSet.sets);
      if (matchSet.player1.id === playerId) {
        for (let i = 0; i < 5; i++) {
          pointsWon += matchStats.player1_scores[i];
          pointsLost += matchStats.player2_scores[i];
        }
      } else if (matchSet.player2.id === playerId) {
        for (let i = 0; i < 5; i++) {
          pointsWon += matchStats.player2_scores[i];
          pointsLost += matchStats.player1_scores[i];
        }
      }
    },
  );

  return [pointsWon, pointsLost];
};

export const sortPlayers = (
  players: Player[],
  matches: {
    match: Match;
    player1: Player;
    player2: Player;
    group: GroupType;
    sets: MatchSet[];
  }[],
): Player[] => {
  return players.toSorted((a, b) => {
    const aWinLoss = calcuateWinLossRatioGame(matches, a.id);
    const bWinLoss = calcuateWinLossRatioGame(matches, b.id);

    const aPointsGame = aWinLoss[0] - aWinLoss[1];
    const bPointsGame = bWinLoss[0] - bWinLoss[1];

    if (aPointsGame !== bPointsGame) {
      return bPointsGame - aPointsGame;
    }
    const aSetRatio = calcuateWinLossRatioSet(matches, a.id);
    const bSetRatio = calcuateWinLossRatioSet(matches, b.id);

    const aPointsSet = aSetRatio[0] - aSetRatio[1];
    const bPointsSet = bSetRatio[0] - bSetRatio[1];

    if (aPointsSet !== bPointsSet) {
      return bPointsSet - aPointsSet;
    }

    const aScoreRatio = calcuateWinLossRatioScore(matches, a.id);
    const bScoreRatio = calcuateWinLossRatioScore(matches, b.id);

    const aPointsScore = aScoreRatio[0] - aScoreRatio[1];
    const bPointsScore = bScoreRatio[0] - bScoreRatio[1];

    if (aPointsScore !== bPointsScore) {
      return bPointsScore - aPointsScore;
    }

    return b.ttr - a.ttr;
  });
};
