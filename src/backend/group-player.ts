import { commands } from "@/bindings";
import { GroupPlayer, Player } from "@/types/db";
import { generateMatchesForGroups } from "@/utils/tournament";
import { deleteMatchesByGroupId, deleteMatchesByPlayerIdAndDivisionId } from "./match";

export async function getGroupPlayersByGroupId(groupId: number): Promise<GroupPlayer[]> {
  return commands.getGroupPlayerByGroupId(groupId);
}

export async function createGroupPlayer(groupPlayer: GroupPlayer): Promise<void> {
  await commands.createGroupPlayer(groupPlayer.group_id, groupPlayer.player_id);
}

export async function createGroupPlayerWithMatches(groupPlayer: GroupPlayer): Promise<void> {
  await createGroupPlayer(groupPlayer);
  await deleteMatchesByGroupId(groupPlayer.group_id);
  const [players, group] = await Promise.all([
    commands.getPlayersByGroupId(groupPlayer.group_id),
    commands.getGroupById(groupPlayer.group_id),
  ]);
  if (!group) return;

  await generateMatchesForGroups([{ id: group.id, division_id: group.division_id, players }]);
}

export async function getPlayersByGroupID(groupId: number): Promise<Player[]> {
  return commands.getPlayersByGroupId(groupId);
}

export async function removePlayerFromGroup(groupId: number, playerId: number, divisionId: number): Promise<void> {
  await Promise.all([
    commands.deleteGroupPlayerByIds(groupId, playerId),
    deleteMatchesByPlayerIdAndDivisionId(playerId, divisionId),
  ]);
}
