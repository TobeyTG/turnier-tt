import { commands } from "@/bindings";
import { PlayerDivision } from "@/types/db";

export async function getPlayerDivisionByPlayerId(playerId: number): Promise<PlayerDivision[]> {
  return commands.getPlayerDivisionByPlayerId(playerId);
}

export async function getPlayerDivisionByDivisionId(divisionId: number): Promise<PlayerDivision[]> {
  return commands.getPlayerDivisionByDivisionId(divisionId);
}

export async function addPlayerToDivisionByName(playerId: number, divisionName: string): Promise<void> {
  await commands.addPlayerToDivisionByName(divisionName, playerId);
}

export async function updatePlayerDivision(
  playerId: number,
  divisionId: number,
  isPresent: boolean,
  setPosition: number | null,
): Promise<void> {
  await commands.updatePlayerDivision(playerId, divisionId, isPresent, setPosition);
}

export async function setBestPlayers(divisionId: number, count: number): Promise<void> {
  await commands.setBestPlayers(divisionId, count);
}
