import { commands } from "@/bindings";
import { Group } from "@/types/db";
import { deleteMatchesByDivisionId } from "./match";

export async function createGroups(divisionId: number, count: number): Promise<Group[]> {
  return commands.createGroups(divisionId, count);
}

export async function getGroupsByDivisionId(divisionId: number): Promise<Group[]> {
  return commands.getGroupsByDivisionId(divisionId);
}

export async function getGroupById(groupId: number): Promise<Group | null> {
  return commands.getGroupById(groupId);
}

export async function removeAllPlayersFromDivisionGroups(divisionId: number): Promise<void> {
  await Promise.all([commands.removeAllPlayersFromDivisionGroups(divisionId), deleteMatchesByDivisionId(divisionId)]);
}

export async function deleteGroups(divisionId: number): Promise<void> {
  await Promise.all([commands.deleteAllGroupsByDivisionId(divisionId), deleteMatchesByDivisionId(divisionId)]);
}
