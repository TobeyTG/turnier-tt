import { useDraggable } from "@dnd-kit/core";
import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

/** Anything that can be dropped on a group: its id is `player-<id>`. */
export function DraggablePlayer({
  playerId,
  children,
  className,
}: {
  playerId: number;
  children: ReactNode;
  className?: string;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `player-${playerId}` });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={cn("cursor-grab touch-none active:cursor-grabbing", isDragging && "opacity-40", className)}
    >
      {children}
    </div>
  );
}
