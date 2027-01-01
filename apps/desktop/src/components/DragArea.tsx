import {
  type Active,
  type Announcements,
  DndContext,
  type DndContextProps,
  type KeyboardCoordinateGetter,
  KeyboardSensor,
  type Over,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { DragCard } from "@/components/DragCard";
import { dragUnderPointer } from "@/utils/dragUnderPointer";
import { aimAt, type Arrow, nextTarget } from "@/utils/nextTarget";
import { pointerOnTarget } from "@/utils/pointerOnTarget";

const arrows: string[] = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"] satisfies Arrow[];

/** With the arrow keys the dragged card jumps from target to target. */
const jumpToTarget: KeyboardCoordinateGetter = (event, { context, currentCoordinates }) => {
  const { collisionRect: card, droppableRects, droppableContainers } = context;
  if (!card || !arrows.includes(event.code)) return undefined;
  event.preventDefault();
  const middle = { x: card.left + card.width / 2, y: card.top + card.height / 2 };
  const targets = droppableContainers.getEnabled().flatMap(({ id, node }) => {
    const box = droppableRects.get(id);
    return box ? [{ box, node }] : [];
  });
  const target = nextTarget(middle, event.code as Arrow, targets);
  if (!target) return currentCoordinates;
  // The box follows the scrolling, so it is read again afterwards.
  target.node.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  const { x, y } = aimAt(middle, target.box);
  return { x: x - card.width / 2, y: y - card.height / 2 };
};

const nameOf = ({ data }: Active | Over) =>
  [data.current?.label ?? "Eintrag", data.current?.detail].filter(Boolean).join(", ");

const announcements: Announcements = {
  onDragStart: ({ active }) => `${nameOf(active)} aufgenommen`,
  onDragOver: ({ over }) => (over ? `Über: ${nameOf(over)}` : "Über keinem Ziel"),
  onDragEnd: ({ active, over }) =>
    over ? `${nameOf(active)} abgelegt: ${nameOf(over)}` : `${nameOf(active)} nicht verschoben`,
  onDragCancel: ({ active }) => `Abgebrochen, ${nameOf(active)} bleibt, wo es war`,
};

const modifiers = [dragUnderPointer];

const accessibility = {
  announcements,
  screenReaderInstructions: {
    draggable: "Leertaste nimmt auf, Pfeiltasten wählen das Ziel, Leertaste legt ab, Escape bricht ab.",
  },
};

/**
 * Everything that can be dragged, by mouse or keyboard. `data: { label }` on draggables and
 * droppables is what screen readers say, and what the card under the pointer shows,
 * there with an optional `detail` above it.
 */
export function DragArea({
  card = true,
  children,
  onDragEnd,
}: Pick<DndContextProps, "children" | "onDragEnd"> & {
  /** Without it, the dragged element moves itself. */
  card?: boolean;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: jumpToTarget, scrollBehavior: "auto" }),
  );
  return (
    <DndContext
      onDragEnd={onDragEnd}
      // Gone or blocked while it was dragged, for example a match another computer has called.
      cancelDrop={({ active }) => !active.data.current?.label}
      sensors={sensors}
      modifiers={card ? modifiers : undefined}
      collisionDetection={pointerOnTarget}
      accessibility={accessibility}
    >
      {children}
      {card && <DragCard />}
    </DndContext>
  );
}
