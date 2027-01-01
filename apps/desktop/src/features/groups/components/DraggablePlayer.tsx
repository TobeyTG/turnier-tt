import { useDraggable } from "@dnd-kit/core";
import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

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
      className={cn("cursor-grab touch-none select-none active:cursor-grabbing", isDragging && "opacity-40", className)}
    >
      {children}
    </div>
  );
}
