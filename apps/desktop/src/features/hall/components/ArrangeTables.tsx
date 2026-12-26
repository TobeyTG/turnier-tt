import { type DragEndEvent, useDraggable, useDroppable } from "@dnd-kit/core";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { commands, type TablePosition } from "@/bindings";
import { DragArea } from "@/components/DragArea";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { hallTablesQuery } from "@/queries";
import { cn } from "@/utils/cn";
import { defaultLayout, GRID, type Layout, moveTable } from "../lib/layout";

interface ArrangeTablesProps {
  count: number;
  /** The saved layout, undefined for the order of the numbers. */
  layout: Layout | undefined;
  onDone: () => void;
}

/** The hall as a grid: every table is dragged to where it stands. Each move is saved at once. */
export function ArrangeTables({ count, layout, onDone }: ArrangeTablesProps) {
  const queryClient = useQueryClient();
  const saved = (layout ?? defaultLayout(count)).positions;
  const move = useMutation({
    // One after the other, so each starts from what the one before it saved.
    scope: { id: "move-table" },
    mutationFn: async (table: TablePosition) => {
      await commands.moveTable(table, saved);
      await queryClient.refetchQueries(hallTablesQuery);
    },
  });
  // Shown at once; if it cannot be saved, the table stands where it was again.
  const moved = move.isPending ? move.variables : undefined;
  const positions = moved ? moveTable(saved, moved.number, moved.column, moved.row) : saved;
  const reset = useMutation({ mutationFn: () => commands.arrangeTables([]), onSuccess: onDone });

  // Always some free cells around, so tables can move further out.
  const columns = Math.min(GRID, Math.max(8, ...positions.map((p) => p.column + 3)));
  const rows = Math.min(GRID, Math.max(5, ...positions.map((p) => p.row + 3)));

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over) return;
    const [column, row] = String(over.id).split("-").map(Number);
    move.mutate({ number: Number(active.id), column, row });
  };

  return (
    <>
      <PageHeader
        title="Tische anordnen"
        description="Ziehe jeden Tisch dorthin, wo er in der Halle steht. Freie Spalten und Zeilen werden zum Gang."
      >
        <Button variant="outline" disabled={!layout || reset.isPending} onClick={() => reset.mutate()}>
          Nach Nummern ordnen
        </Button>
        <Button onClick={onDone}>Fertig</Button>
      </PageHeader>
      <DragArea onDragEnd={onDragEnd}>
        <div className="overflow-auto pb-2">
          <div
            className="grid w-max min-w-full gap-2"
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(6rem, 1fr))` }}
          >
            {Array.from({ length: rows * columns }, (_, index) => {
              const [column, row] = [index % columns, Math.floor(index / columns)];
              const table = positions.find((p) => p.column === column && p.row === row);
              return (
                <Cell key={index} id={`${column}-${row}`}>
                  {table && <Tile number={table.number} />}
                </Cell>
              );
            })}
          </div>
        </div>
      </DragArea>
    </>
  );
}

function Cell({ id, children }: { id: string; children: React.ReactNode }) {
  const [column, row] = id.split("-").map(Number);
  const { setNodeRef, isOver } = useDroppable({ id, data: { label: `Reihe ${row + 1}, Platz ${column + 1}` } });
  return (
    <div
      ref={setNodeRef}
      data-testid={`cell-${id}`}
      className={cn("h-16 rounded-md border border-dashed p-1", isOver && "border-primary bg-primary/10")}
    >
      {children}
    </div>
  );
}

function Tile({ number }: { number: number }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: number,
    data: { label: `Tisch ${number}` },
  });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      data-testid={`place-${number}`}
      style={transform ? { transform: `translate(${transform.x}px, ${transform.y}px)` } : undefined}
      className={cn(
        "relative grid size-full cursor-grab touch-none place-items-center rounded-sm bg-table text-sm font-semibold text-white select-none",
        isDragging && "z-10 cursor-grabbing shadow-lg",
      )}
    >
      Tisch {number}
    </div>
  );
}
