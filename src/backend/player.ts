import { commands, Player_Deserialize } from "@/bindings";
import { Player } from "@/types/db";
import { addPlayerToDivisionByName } from "./player-division";

export type PlayerInput = Player_Deserialize & {
  divisions?: Record<string, boolean>;
  divisionName?: string;
};

async function addPlayerToDivisions(playerId: number, divisions: Record<string, boolean>) {
  await Promise.all(
    Object.entries(divisions)
      .filter(([, isParticipating]) => isParticipating)
      .map(([divisionId]) => commands.createPlayerDivision(playerId, Number(divisionId))),
  );
}

export async function createPlayer({ divisions, divisionName, ...playerData }: PlayerInput): Promise<Player> {
  const createdPlayer = await commands.createPlayer(playerData);
  if (divisions) await addPlayerToDivisions(createdPlayer.id, divisions);
  if (divisionName) await addPlayerToDivisionByName(createdPlayer.id, divisionName);
  return createdPlayer;
}

export async function getPlayers(): Promise<Player[]> {
  return commands.getPlayers();
}

export async function deletePlayer(id: number): Promise<void> {
  await commands.deletePlayerById(id);
}

export async function updatePlayer(player: Player, updatedDivisions: Record<string, boolean>): Promise<void> {
  await commands.updatePlayerById(player.id, player);
  await commands.deleteAllPlayerDivisionByPlayerId(player.id);
  await addPlayerToDivisions(player.id, updatedDivisions);
}

export async function getPlayersByDivisionId(divisionId: number): Promise<Player[]> {
  return commands.getPlayersByDivisionId(divisionId);
}

export async function getPlayersByDivisionIdNotInGroup(divisionId: number): Promise<Player[]> {
  const [groupPlayers, players] = await Promise.all([
    commands.getGroupPlayerByDivisionId(divisionId),
    getPlayersByDivisionId(divisionId),
  ]);
  const inGroup = new Set(groupPlayers.map((groupPlayer) => groupPlayer.player_id));
  return players.filter((player) => !inGroup.has(player.id));
}

export async function getPlayerByDivisionIdNotInKo(divisionId: number): Promise<Player[]> {
  const [koMatches, players] = await Promise.all([
    commands.getKoMatchesByDivisionId(divisionId),
    getPlayersByDivisionId(divisionId),
  ]);
  const inKo = new Set(koMatches.flatMap(({ match }) => [match.player1, match.player2]));
  return players.filter((player) => !inKo.has(player.id));
}
