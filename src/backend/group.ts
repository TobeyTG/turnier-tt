import { Group } from "@/types/db";
import { invokeWithErrorHandling } from "./invoke";
import { deleteMatchesByDivisionId } from "./match";

export async function createGroups(divisionId: number, count: number, qualifyingPlaces: number): Promise<Group[]> {
  return invokeWithErrorHandling<Group[]>("create_groups", {
    divisionId,
    groupCount: count,
    qualifyingPlaces,
  });
}

export async function getGroupsByDivisionId(divisionId: number): Promise<Group[]> {
  return invokeWithErrorHandling<Group[]>("get_groups_by_division_id", { divisionId });
}

export async function getGroupById(groupId: number): Promise<Group> {
  return invokeWithErrorHandling<Group>("get_group_by_id", { id: groupId });
}

export async function removeAllPlayersFromDivisionGroups(divisionId: number): Promise<void> {
  await Promise.all([
    invokeWithErrorHandling<void>("remove_all_players_from_division_groups", { divisionId }),
    deleteMatchesByDivisionId(divisionId),
  ]);
}

export async function deleteGroups(divisionId: number): Promise<void> {
  await Promise.all([
    invokeWithErrorHandling<void>("delete_all_groups_by_division_id", { divisionId }),
    deleteMatchesByDivisionId(divisionId),
  ]);
}
