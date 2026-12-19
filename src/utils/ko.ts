import { createMatch, getKoMatchesByDivisionId, getMatchById, updateMatchById } from "@/backend/match";
import { Match_Deserialize } from "@/bindings";
import { Match, Player } from "@/types/db";
import { shuffle } from "@/utils/tournament";

export async function generateKoTree(count: number, division_id: number): Promise<void> {
  const rounds = Math.ceil(Math.log2(count));
  await createKoTree(rounds, division_id, undefined);
}

const createKoTree = async (round: number, division_id: number, parent: Match | undefined): Promise<void> => {
  if (round < 1) {
    return;
  }

  const data: Match_Deserialize = {
    division_id: division_id,
    done: false,
    match_type: "ko",
    parent_match_id: parent?.id ?? null,
    round: round,
  };
  const match = await createMatch(data);

  await Promise.all([createKoTree(round - 1, division_id, match), createKoTree(round - 1, division_id, match)]);
};

export async function drawToKo(players: Player[], division_id: number): Promise<void> {
  const matches = await getKoMatchesByDivisionId(division_id);

  const lowestRound = Math.min(...matches.map((match) => match.match.round!));
  const initialMatches = matches.filter((match) => match.match.round === lowestRound);

  const shuffledPlayers = shuffle(players);

  const promises = [];

  for (let i = 0; i < initialMatches.length; i++) {
    const match = initialMatches[i];
    const player1 = shuffledPlayers[i * 2];
    const player2 = shuffledPlayers[i * 2 + 1];

    const matchData = {
      ...match.match,
      player1: player1 ? player1.id : null,
      player2: player2 ? player2.id : null,
    } as Match;

    promises.push(updateMatchById(matchData));
  }

  await Promise.all(promises);
}

export async function advancePlayerInKo(Match: Match): Promise<void> {
  if (!Match.parent_match_id) {
    return;
  }

  const parentMatch = await getMatchById(Match.parent_match_id);

  if (!parentMatch) {
    return;
  }

  const matchData = {
    ...parentMatch.match,
  } as Match;

  if (!matchData.player1) {
    matchData.player1 = Match.winner;
  } else if (!matchData.player2) {
    matchData.player2 = Match.winner;
  }

  await updateMatchById(matchData);
}
