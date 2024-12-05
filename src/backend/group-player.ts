import { GroupPlayer, Player } from "@/types/db";
import { invokeWithErrorHandling } from "./invoke";
import { deleteMatchesByGroupId, deleteMatchesByPlayerIdAndDivisionId } from "./match";
import { getGroupById } from "./group";
import { generateMatchesForGroups } from "@/utils/tournament";

export async function getGroupPlayersByGroupId(groupId: number): Promise<GroupPlayer[]> {
  return invokeWithErrorHandling<GroupPlayer[]>("get_group_player_by_group_id", { groupId });
}

export async function createGroupPlayer(groupPlayer: GroupPlayer): Promise<void> {
  await invokeWithErrorHandling<void>("create_group_player", {
    groupId: groupPlayer.group_id,
    playerId: groupPlayer.player_id,
  });
}

export async function createGroupPlayerWithMatches(groupPlayer: GroupPlayer): Promise<void> {
  await invokeWithErrorHandling<void>("create_group_player", {
    groupId: groupPlayer.group_id,
    playerId: groupPlayer.player_id,
  });
  await deleteMatchesByGroupId(groupPlayer.group_id);
  const playerIds = await getGroupPlayersByGroupId(groupPlayer.group_id).then((groupPlayers) =>
    groupPlayers.map((groupPlayer) => groupPlayer.player_id),
  );
  const players = await Promise.all(
    playerIds.map((playerId) => invokeWithErrorHandling<Player>("get_player_by_id", { id: playerId })),
  );
  const group = await getGroupById(groupPlayer.group_id);

  const groupData = {
    id: groupPlayer.group_id,
    division_id: group.division_id,
    players,
  };

  await generateMatchesForGroups([groupData]);
}

export async function getPlayersByGroupID(groupId: number): Promise<Player[]> {
  return invokeWithErrorHandling<Player[]>("get_players_by_group_id", { groupId });
}

export async function removePlayerFromGroup(groupId: number, playerId: number, divisionId: number): Promise<void> {
  await Promise.all([
    invokeWithErrorHandling<void>("delete_group_player_by_ids", { groupId, playerId }),
    deleteMatchesByPlayerIdAndDivisionId(playerId, divisionId),
  ]);
}
