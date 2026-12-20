import { DndContext, type DragEndEvent, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { useMutation } from "@tanstack/react-query";
import { commands } from "@/bindings";
import type { Group } from "@/types/db";
import { draggedPlayerId, droppedGroupId } from "./dndIds";
import { GroupStandings } from "./GroupStandings";
import { UnassignedPlayers } from "./UnassignedPlayers";

/** Group cards plus the unassigned list; drag a player onto a group to add or move them. */
export function GroupsBoard({
  divisionId,
  groups,
  qualifying,
}: {
  divisionId: number;
  groups: Group[];
  qualifying: number;
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const move = useMutation({
    mutationFn: ({ groupId, playerId }: { groupId: number; playerId: number }) =>
      commands.addPlayerToGroup(groupId, playerId),
  });
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const playerId = draggedPlayerId(active.id);
    const groupId = droppedGroupId(over?.id);
    if (playerId !== undefined && groupId !== undefined) move.mutate({ groupId, playerId });
  };

  return (
    <DndContext sensors={sensors} onDragEnd={onDragEnd}>
      <div className="flex items-start gap-10">
        <div className="grid min-w-0 flex-1 gap-x-14 gap-y-12 2xl:grid-cols-2">
          {groups.map((group) => (
            <GroupStandings key={group.id} group={group} qualifying={qualifying} editable />
          ))}
        </div>
        <UnassignedPlayers divisionId={divisionId} />
      </div>
    </DndContext>
  );
}
