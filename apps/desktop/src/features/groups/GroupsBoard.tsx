import { Suspense, useState } from "react";
import {
  DndContext,
  DragOverlay,
  type DragEndEvent,
  type DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { useMutation } from "@tanstack/react-query";
import { GripVertical } from "lucide-react";
import { commands } from "@/bindings";
import { Skeleton } from "@/components/ui/skeleton";
import type { Group } from "@/types/db";
import { draggedPlayerId, droppedGroupId } from "./dndIds";
import { GroupStandings } from "./GroupStandings";
import { type GroupSize, groupSizes } from "./sizes";
import { UnassignedPlayers } from "./UnassignedPlayers";

/** The groups plus the unassigned list; drag a player onto a group to add or move them. */
export function GroupsBoard({
  divisionId,
  groups,
  qualifying,
  size,
}: {
  divisionId: number;
  groups: Group[];
  qualifying: number;
  size: GroupSize;
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const [dragged, setDragged] = useState<string>();
  const move = useMutation({
    mutationFn: ({ groupId, playerId }: { groupId: number; playerId: number }) =>
      commands.addPlayerToGroup(groupId, playerId),
  });
  const onDragStart = ({ active }: DragStartEvent) => setDragged(active.data.current?.label);
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setDragged(undefined);
    const playerId = draggedPlayerId(active.id);
    const groupId = droppedGroupId(over?.id);
    if (playerId !== undefined && groupId !== undefined) move.mutate({ groupId, playerId });
  };

  return (
    <DndContext
      sensors={sensors}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => setDragged(undefined)}
    >
      <div className="flex items-start gap-8">
        <div
          className="grid min-w-0 flex-1 gap-x-10 gap-y-8"
          style={{ gridTemplateColumns: `repeat(auto-fill, minmax(min(${groupSizes[size].column}, 100%), 1fr))` }}
        >
          {groups.map((group) => (
            <Suspense key={group.id} fallback={<Skeleton className="h-48" />}>
              <GroupStandings group={group} qualifying={qualifying} size={size} editable />
            </Suspense>
          ))}
        </div>
        <UnassignedPlayers divisionId={divisionId} />
      </div>
      <DragOverlay dropAnimation={null}>
        {dragged && (
          <div className="flex w-max cursor-grabbing items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm font-medium shadow-lg">
            <GripVertical className="size-4 text-muted-foreground" />
            {dragged}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
