import type { ClientRect, Modifier } from "@dnd-kit/core";

/** How far to move a card of `size` so that its middle lies on a point `grab` from its start. */
export const shiftToPointer = (grab: number, size: number) => grab - size / 2;

const firstRow = new WeakMap<Event, ClientRect>();

/**
 * The dragged card is often smaller than the row it was picked up from, and would hang from the
 * row's left edge, away from the pointer. This puts its middle under the pointer, or on the
 * middle of the row when dragged by keyboard: there the middle of the card chooses the target.
 *
 * Only the card's size counts: its position is measured when the drag is already under way.
 * The row counts where it was picked up: the card hangs from there even if the list moves on.
 */
export const dragUnderPointer: Modifier = ({ activatorEvent, activeNodeRect, draggingNodeRect, transform }) => {
  if (!activeNodeRect || !activatorEvent) return transform;
  const row = firstRow.get(activatorEvent) ?? activeNodeRect;
  firstRow.set(activatorEvent, row);
  if (!draggingNodeRect) return transform;
  const grab =
    activatorEvent instanceof MouseEvent
      ? { x: activatorEvent.clientX - row.left, y: activatorEvent.clientY - row.top }
      : { x: row.width / 2, y: row.height / 2 };
  return {
    ...transform,
    x: transform.x + shiftToPointer(grab.x, draggingNodeRect.width),
    y: transform.y + shiftToPointer(grab.y, draggingNodeRect.height),
  };
};
