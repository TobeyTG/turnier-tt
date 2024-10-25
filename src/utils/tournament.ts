import { createGroupPlayer } from "@/backend/group-player";
import { createMatch } from "@/backend/match";
import { Group, Match, Player } from "@/types/db";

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
  playerIds: number[];
  division_id: number;
}

export function shufflePlayersToGroups(players: Player[], groups: Group[]): Groups[] {
  const shuffledPlayers = shuffle(players);
  const groupSize = Math.floor(players.length / groups.length);
  const extraPlayers = players.length % groups.length;
  const result: Groups[] = [];

  for (let i = 0; i < groups.length; i++) {
    const size = i < extraPlayers ? groupSize + 1 : groupSize;
    const group = shuffledPlayers.splice(0, size);

    result.push({
      id: groups[i].id,
      playerIds: group.map((player) => player.id),
      division_id: groups[i].division_id,
    });
  }

  return result;
}

export async function generateShuffledGroups(players: Player[], groups: Group[]) {
  const shuffledGroups = shufflePlayersToGroups(players, groups);
  const promises = shuffledGroups.map((group) =>
    Promise.all(group.playerIds.map((playerId) => createGroupPlayer({ group_id: group.id, player_id: playerId }))),
  );
  await Promise.all(promises);
  await generateMatchesForGroups(shuffledGroups);
}

function shuffle<T>(array: T[]): T[] {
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
  const playerIds = group.playerIds;
  const promises = [];

  for (let i = 0; i < playerIds.length; i++) {
    for (let j = i + 1; j < playerIds.length; j++) {
      const match: Match = {
        player1: playerIds[i],
        player2: playerIds[j],
        division_id: group.division_id,
        group_id: group.id,
        match_type: "group",
        done: false,
      };
      promises.push(createMatch(match));
    }
  }

  await Promise.all(promises);
}
