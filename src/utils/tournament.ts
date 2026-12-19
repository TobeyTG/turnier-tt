import { createGroupPlayer } from "@/backend/group-player";
import { createMatch } from "@/backend/match";
import { Match_Deserialize } from "@/bindings";
import { Group, Match, Player, PlayerDivision } from "@/types/db";

export function calculateGroupSizes(players: number, groups: number): string {
  if (players === 0) {
    return "0x 0er";
  }
  if (groups === 0) {
    return "0x 0er";
  }
  const baseSize = Math.floor(players / groups);
  const extraPlayers = players % groups;
  const sizeCounts: { [key: number]: number } = {};

  if (extraPlayers > 0) {
    sizeCounts[baseSize + 1] = extraPlayers;
  }

  if (groups - extraPlayers > 0) {
    sizeCounts[baseSize] = groups - extraPlayers;
  }

  const result = Object.entries(sizeCounts)
    .map(([size, count]) => `${count}x ${size}er`)
    .join(" ");

  return result;
}

export interface Groups {
  id: number;
  players: Player[];
  division_id: number;
}

export function shufflePlayersToGroups(
  players: Player[],
  groups: Group[],
  playerDivisions: PlayerDivision[],
): Groups[] {
  const setPlayers = playerDivisions
    .filter((pd) => pd.set_position !== null && pd.set_position !== undefined)
    .map((pd) => ({
      ...players.find((player) => player.id === pd.player_id),
      set_number: pd.set_position,
      division_id: pd.division_id,
    }))
    .toSorted((a, b) => a.set_number! - b.set_number!);

  const result: Groups[] = groups.map((group) => ({
    id: group.id,
    players: [],
    division_id: group.division_id,
  }));

  setPlayers.forEach((player, index) => {
    const groupIndex = index % groups.length;
    result[groupIndex].players.push(player as Player);
  });

  const remainingPlayers = players.filter((player) => !setPlayers.some((setPlayer) => setPlayer.id === player.id));
  const shuffledRemainingPlayers = shuffle(remainingPlayers);
  let groupIndex = 0;

  shuffledRemainingPlayers.forEach((player) => {
    result[groupIndex].players.push(player);
    groupIndex = (groupIndex + 1) % groups.length;
  });

  return result;
}

export async function generateShuffledGroups(players: Player[], groups: Group[], playerDivisions: PlayerDivision[]) {
  const shuffledGroups = shufflePlayersToGroups(players, groups, playerDivisions);
  const promises = shuffledGroups.map((group) =>
    Promise.all(group.players.map((player) => createGroupPlayer({ group_id: group.id, player_id: player.id }))),
  );
  await Promise.all(promises);
  await generateMatchesForGroups(shuffledGroups);
}

export function shuffle<T>(array: T[]): T[] {
  const result = [...array];

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}

export function calculateAverageTTR(players: Player[]): number {
  const sum = players.reduce((acc, player) => acc + player.ttr, 0);
  return Math.round(sum / players.length);
}

export async function generateMatchesForGroups(groups: Groups[]) {
  const promises = groups.map((group) => generateMatchesForGroup(group));
  await Promise.all(promises);
}

async function generateMatchesForGroup(group: Groups) {
  const players: Player[] = [...group.players];
  const BYE_PLAYER: Player = {
    id: -1,
    first_name: "Bye",
    last_name: "",
    ttr: 0,
    birth_year: 0,
    club: null,
    gender: "men",
  };

  players.sort((a, b) => b.ttr - a.ttr);
  if (players.length % 2 !== 0) players.push(BYE_PLAYER);

  const numRounds = players.length - 1;
  const numPlayers = players.length;
  const promises: Promise<Match>[] = [];

  const isBye = (player: Player) => player.id === BYE_PLAYER.id;

  const createMatchIfValid = (player1: Player, player2: Player, round: number) => {
    if (!isBye(player1) && !isBye(player2)) {
      const match: Match_Deserialize = {
        player1: player1.id,
        player2: player2.id,
        division_id: group.division_id,
        group_id: group.id,
        match_type: "group",
        done: false,
        round,
      };
      promises.push(createMatch(match));
    }
  };

  for (let round = 0; round < numRounds; round++) {
    for (let i = 0; i < numPlayers / 2; i++) {
      const player1 = players[i];
      const player2 = players[numPlayers - 1 - i];
      createMatchIfValid(player1, player2, round + 1);
    }
    players.splice(1, 0, players.pop()!);
  }

  await Promise.all(promises);
}
