import { DragOverlay } from "@dnd-kit/core";
import { GripVertical } from "lucide-react";

/** The name that follows the pointer while a player or match is dragged. */
export function DragCard({ label }: { label: string | undefined }) {
  return (
    <DragOverlay dropAnimation={null}>
      {label && (
        <div
          data-testid="drag-card"
          className="flex w-max cursor-grabbing items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm font-medium shadow-lg"
        >
          <GripVertical className="size-4 text-muted-foreground" />
          {label}
        </div>
      )}
    </DragOverlay>
  );
}
