import { getDivisionByID } from "@/backend/division";
import { getGroupsByDivisionId } from "@/backend/group";
import { getGroupPlayersByGroupId } from "@/backend/group-player";
import { getMatchesByDivisionIdDone } from "@/backend/match";
import { getPlayerByDivisionIdNotInKo, getPlayersByDivisionId } from "@/backend/player";
import { Division, Group, Match, MatchSet, Player } from "@/types/db";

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

export const parseIndividualScore = (score: number | string): [number, number] | [undefined, undefined] => {
  if (score === "+0") return [11, 0]; 
  if (score === "-0") return [0, 11];
  const numericScore = typeof score === "string" ? parseInt(score, 10) : score;

  if (numericScore === 0) return [0, 0];
  if (numericScore > 0 && numericScore < 10) return [11, numericScore];
  if (numericScore < 0 && numericScore > -10) return [Math.abs(numericScore), 11];
  if (numericScore === 10) return [12, 10];
  if (numericScore === -10) return [10, 12];
  if (numericScore > 10) return [numericScore + 2, numericScore];
  if (numericScore < -10) return [Math.abs(numericScore), Math.abs(numericScore) + 2];
  return [undefined, undefined];
};

export const parseScoreInput = (scoreInput: string): MatchStats => {
  const scores = scoreInput.split(",").map((score) => score.trim()); 
  let player1Wins = 0;
  let player2Wins = 0;
  const player1_scores: number[] = [];
  const player2_scores: number[] = [];

  scores.forEach((score) => {
    if (player1Wins >= 3 || player2Wins >= 3) return;
    const [p1, p2] = parseIndividualScore(score);
    if (p1 === undefined || p2 === undefined) return;
    player1_scores.push(p1);
    player2_scores.push(p2);
    if (p1 > p2) player1Wins++;
    else if (p1 < p2) player2Wins++;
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

export const calcuateWinLossRatioGame = (
  matchSets: [Match, Player, Player, Group, Division, MatchSet[]][],
  playerId: number,
): [number, number] => {
  let wins = 0;
  let losses = 0;

  matchSets.forEach(([, player1, player2, , , matchSets]) => {
    const matchStats = generateMatchStats(matchSets);
    if (player1.id == playerId) {
      if (matchStats.winner === "player1") {
        wins++;
      } else if (matchStats.winner === "player2") {
        losses++;
      }
    } else if (player2.id === playerId) {
      if (matchStats.winner === "player2") {
        wins++;
      } else if (matchStats.winner === "player1") {
        losses++;
      }
    }
  });

  return [wins, losses];
};

export const getPlayersQualifiedForKo = async (division_id: number) => {
  const [players, matches, groups, playersNotInKo, division] = await Promise.all([
    getPlayersByDivisionId(division_id),
    getMatchesByDivisionIdDone(division_id),
    getGroupsByDivisionId(division_id),
    getPlayerByDivisionIdNotInKo(division_id),
    getDivisionByID(division_id),
  ]);

  const sortedPlayers = sortPlayers(players, matches);

  const groupPlayersPromises = groups.map((group) => getGroupPlayersByGroupId(group.id));
  const groupPlayersArrays = await Promise.all(groupPlayersPromises);
  const groupPlayers = groupPlayersArrays.flat();

  const playerGroupMap = new Map<number, number>();
  groupPlayers.forEach((gp) => {
    playerGroupMap.set(gp.player_id, gp.group_id);
  });

  const playersByGroup = sortedPlayers.reduce(
    (acc, player) => {
      const groupId = playerGroupMap.get(player.id);
      if (groupId) {
        if (!acc[groupId]) acc[groupId] = [];
        acc[groupId].push(player);
      }
      return acc;
    },
    {} as Record<number, Player[]>,
  );

  let qualifiedPlayers: Player[] = [];
  groups.forEach((group) => {
    const qualifyingPlaces = division.qualifying_places || 0;
    const groupPlayers = playersByGroup[group.id] || [];
    qualifiedPlayers = qualifiedPlayers.concat(groupPlayers.slice(0, qualifyingPlaces));
  });

  const koTreeSize = Math.pow(2, Math.ceil(Math.log2(qualifiedPlayers.length)));
  const spotsToFill = koTreeSize - qualifiedPlayers.length;

  if (spotsToFill > 0) {
    const remainingPlayers = sortedPlayers.filter((player) => !qualifiedPlayers.includes(player));
    qualifiedPlayers = qualifiedPlayers.concat(remainingPlayers.slice(0, spotsToFill));
  }

  const playersNotInKoButQualified = qualifiedPlayers.filter((player) =>
    playersNotInKo.some((p) => p.id === player.id),
  );

  return playersNotInKoButQualified;
};

export const calcuateWinLossRatioSet = (
  matchSets: [Match, Player, Player, Group, Division, MatchSet[]][],
  playerId: number,
): [number, number] => {
  let setsWon = 0;
  let setsLost = 0;

  matchSets.forEach(([, player1, player2, , , matchSets]) => {
    const matchStats = generateMatchStats(matchSets);
    if (player1.id === playerId) {
      for (let i = 0; i < 5; i++) {
        if (matchStats.player1_scores[i] > matchStats.player2_scores[i]) {
          setsWon++;
        } else if (matchStats.player2_scores[i] > matchStats.player1_scores[i]) {
          setsLost++;
        }
      }
    } else if (player2.id === playerId) {
      for (let i = 0; i < 5; i++) {
        if (matchStats.player2_scores[i] > matchStats.player1_scores[i]) {
          setsWon++;
        } else if (matchStats.player1_scores[i] > matchStats.player2_scores[i]) {
          setsLost++;
        }
      }
    }
  });

  return [setsWon, setsLost];
};

export const calcuateWinLossRatioScore = (
  matchSets: [Match, Player, Player, Group, Division, MatchSet[]][],
  playerId: number,
): [number, number] => {
  let pointsWon = 0;
  let pointsLost = 0;

  matchSets.forEach(([, player1, player2, , , matchSets]) => {
    const matchStats = generateMatchStats(matchSets);
    if (player1.id === playerId) {
      for (let i = 0; i < 5; i++) {
        pointsWon += matchStats.player1_scores[i];
        pointsLost += matchStats.player2_scores[i];
      }
    } else if (player2.id === playerId) {
      for (let i = 0; i < 5; i++) {
        pointsWon += matchStats.player2_scores[i];
        pointsLost += matchStats.player1_scores[i];
      }
    }
  });

  return [pointsWon, pointsLost];
};

export const sortPlayers = (
  players: Player[],
  matches: [Match, Player, Player, Group, Division, MatchSet[]][],
): Player[] => {
  return players.sort((a, b) => {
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
