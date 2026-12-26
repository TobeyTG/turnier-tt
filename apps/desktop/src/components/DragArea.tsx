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

const nameOf = (item: Active | Over) => item.data.current?.label ?? "Eintrag";

const announcements: Announcements = {
  onDragStart: ({ active }) => `${nameOf(active)} aufgenommen`,
  onDragOver: ({ over }) => (over ? `Über: ${nameOf(over)}` : "Über keinem Ziel"),
  onDragEnd: ({ active, over }) =>
    over ? `${nameOf(active)} abgelegt: ${nameOf(over)}` : `${nameOf(active)} nicht verschoben`,
  onDragCancel: ({ active }) => `Abgebrochen, ${nameOf(active)} bleibt, wo es war`,
};

const accessibility = {
  announcements,
  screenReaderInstructions: {
    draggable: "Leertaste nimmt auf, Pfeiltasten wählen das Ziel, Leertaste legt ab, Escape bricht ab.",
  },
};

/**
 * Everything that can be dragged, by mouse or keyboard. `data: { label }` on draggables and
 * droppables is what screen readers say.
 */
export function DragArea(props: Omit<DndContextProps, "sensors" | "collisionDetection" | "accessibility">) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: jumpToTarget, scrollBehavior: "auto" }),
  );
  return <DndContext {...props} sensors={sensors} collisionDetection={pointerOnTarget} accessibility={accessibility} />;
}
