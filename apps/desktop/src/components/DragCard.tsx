import { DragOverlay, useDndContext } from "@dnd-kit/core";
import { GripVertical } from "lucide-react";

/** The name that follows the pointer while something is dragged. */
export function DragCard() {
  const { label, detail } = useDndContext().active?.data.current ?? {};
  return (
    <DragOverlay dropAnimation={null}>
      {label && (
        <div
          data-testid="drag-card"
          className="flex w-max max-w-96 cursor-grabbing items-center gap-2 rounded-md border bg-popover px-3 py-2 text-sm font-medium shadow-lg"
        >
          <GripVertical className="size-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0">
            {detail && <div className="truncate text-xs font-normal text-muted-foreground">{detail}</div>}
            <div className="truncate">{label}</div>
          </div>
        </div>
      )}
    </DragOverlay>
  );
}
