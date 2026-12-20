import { commands } from "@/bindings";
import { Player } from "@/types/db";

export async function getPlayers(): Promise<Player[]> {
  return commands.getPlayers();
}

export async function deletePlayer(id: number): Promise<void> {
  await commands.deletePlayerById(id);
}

export async function getPlayersByDivisionId(divisionId: number): Promise<Player[]> {
  return commands.getPlayersByDivisionId(divisionId);
}
