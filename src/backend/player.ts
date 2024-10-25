import { GroupPlayer, Player } from "@/types/db";
import { addPlayerToDivisionByName } from "./player-division";
import { invokeWithErrorHandling } from "./invoke";
import { getKoMatchesByDivisionId } from "./match";

async function handlePlayerDivisions(playerId: number, divisions: Record<string, boolean>) {
  const divisionPromises = Object.entries(divisions)
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    .filter(([_, isParticipating]) => isParticipating)
    .map(([divisionId]) =>
      invokeWithErrorHandling("create_player_division", {
        playerId: Number(playerId),
        divisionId: Number(divisionId),
      }),
    );

  await Promise.all(divisionPromises);
}

export async function createPlayer(player: Player): Promise<Player> {
  const { divisions, divisionName, ...playerData } = player;
  const createdPlayer: Player = await invokeWithErrorHandling<Player>("create_player", { player: playerData });

  if (divisions) {
    await handlePlayerDivisions(Number(createdPlayer.id), divisions);
  }
  if (divisionName) {
    await addPlayerToDivisionByName(Number(createdPlayer.id), divisionName);
  }
  return createdPlayer;
}

export async function getPlayers(): Promise<Player[]> {
  return invokeWithErrorHandling<Player[]>("get_players");
}

export async function deletePlayer(id: number): Promise<void> {
  return invokeWithErrorHandling<void>("delete_player_by_id", { id });
}

export async function updatePlayer(player: Player, updatedDivisions: Record<string, boolean>): Promise<void> {
  await invokeWithErrorHandling<void>("update_player_by_id", {
    id: player.id,
    player: player,
  });

  if (!updatedDivisions) return;

  await invokeWithErrorHandling<void>("delete_all_player_division_by_player_id", { playerId: player.id });

  await handlePlayerDivisions(player.id, updatedDivisions);
}

export async function getPlayersByDivisionId(divisionId: number): Promise<Player[]> {
  return invokeWithErrorHandling<Player[]>("get_players_by_division_id", { divisionId });
}

export async function getPlayersByDivisionIdNotInGroup(divisionId: number): Promise<Player[]> {
  const [group_players, players] = await Promise.all([
    invokeWithErrorHandling<GroupPlayer[]>("get_group_player_by_division_id", { divisionId }),
    getPlayersByDivisionId(divisionId),
  ]);

  const playerIds = group_players.map((gp) => gp.player_id);
  return players.filter((player) => !playerIds.includes(player.id));
}

export async function getPlayerByDivisionIdNotInKo(divisionId: number): Promise<Player[]> {
  const [ko_matches, players] = await Promise.all([
    getKoMatchesByDivisionId(divisionId),
    getPlayersByDivisionId(divisionId),
  ]);

  const playerIds = ko_matches.map((match) => match[1]?.id).concat(ko_matches.map((match) => match[2]?.id));
  return players.filter((player) => !playerIds.includes(player.id));
}
