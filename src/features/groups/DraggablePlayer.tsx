import { useDraggable } from "@dnd-kit/core";
import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

/** Anything that can be dropped on a group: its id is `player-<id>`, its label shows under the cursor. */
export function DraggablePlayer({
  playerId,
  label,
  children,
  className,
}: {
  playerId: number;
  label: string;
  children: ReactNode;
  className?: string;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `player-${playerId}`, data: { label } });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={cn("cursor-grab touch-none select-none active:cursor-grabbing", isDragging && "opacity-30", className)}
    >
      {children}
    </div>
  );
}
