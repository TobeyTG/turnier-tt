import { PlayerDivision } from "@/types/db";
import { invokeWithErrorHandling } from "./invoke";

export async function getPlayerDivisionByPlayerId(playerId: number): Promise<PlayerDivision[]> {
  return invokeWithErrorHandling<PlayerDivision[]>("get_player_division_by_player_id", { playerId });
}

export async function getPlayerDivisionByDivisionId(divisionId: number): Promise<PlayerDivision[]> {
  return invokeWithErrorHandling<PlayerDivision[]>("get_player_division_by_division_id", { divisionId });
}

export async function addPlayerToDivisionByName(playerId: number, divisionName: string): Promise<void> {
  await invokeWithErrorHandling<void>("add_player_to_division_by_name", { playerId, divisionName });
}
