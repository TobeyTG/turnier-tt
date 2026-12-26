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
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { GripVertical } from "lucide-react";
import { commands } from "@/bindings";
import { Skeleton } from "@/components/ui/skeleton";
import { entrantOf } from "@/features/divisions/lib/labels";
import { impactOf, impactText, involving, losesData } from "@/features/matches/lib/impact";
import { divisionMatchesQuery, divisionQuery } from "@/queries";
import { confirm } from "@/utils/confirm";
import type { Group } from "@/types/db";
import { draggedPlayerId, droppedGroupId } from "../lib/dndIds";
import { GroupStandings } from "./GroupStandings";
import { type GroupSize, groupSizes } from "../lib/sizes";
import { UnassignedPlayers } from "./UnassignedPlayers";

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
  const queryClient = useQueryClient();
  const { data: division } = useSuspenseQuery(divisionQuery(divisionId));
  const move = useMutation({
    mutationFn: async ({ groupId, playerId, label }: { groupId: number; playerId: number; label?: string }) => {
      // Leaving a group deletes the player's matches there; ask when results or running games go with them.
      const matches = await queryClient.fetchQuery(divisionMatchesQuery(divisionId));
      const impact = impactOf(
        matches.filter((m) => m.group && m.match.group_id !== groupId).filter(involving(playerId)),
      );
      if (
        losesData(impact) &&
        !(await confirm({
          title: `${label ?? "Spieler"} in eine andere Gruppe verschieben?`,
          description: `${entrantOf(division.division_type)} verlässt die bisherige Gruppe. ${impactText(impact)}`,
          confirmLabel: "Verschieben",
        }))
      )
        return;
      await commands.addPlayerToGroup(groupId, playerId);
    },
  });
  const onDragStart = ({ active }: DragStartEvent) => setDragged(active.data.current?.label);
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setDragged(undefined);
    const playerId = draggedPlayerId(active.id);
    const groupId = droppedGroupId(over?.id);
    if (playerId !== undefined && groupId !== undefined)
      move.mutate({ groupId, playerId, label: active.data.current?.label });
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
