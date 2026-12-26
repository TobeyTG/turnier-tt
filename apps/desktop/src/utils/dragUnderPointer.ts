import type { Modifier } from "@dnd-kit/core";

/** How far to move a card of `size` so that a point `grab` from its start lies on it. */
export function shiftToPointer(grab: number, size: number, margin = 12) {
  const inset = Math.min(margin, size / 2);
  return grab - Math.min(Math.max(grab, inset), size - inset);
}

/**
 * The dragged card is often smaller than the row it was picked up from, and would hang from the
 * row's left edge, away from the pointer. This moves it under the pointer.
 *
 * Only the card's size counts: its position is measured when the drag is already under way.
 */
export const dragUnderPointer: Modifier = ({ activatorEvent, activeNodeRect: row, draggingNodeRect, transform }) => {
  if (!row || !draggingNodeRect || !(activatorEvent instanceof MouseEvent)) return transform;
  return {
    ...transform,
    x: transform.x + shiftToPointer(activatorEvent.clientX - row.left, draggingNodeRect.width),
    y: transform.y + shiftToPointer(activatorEvent.clientY - row.top, draggingNodeRect.height),
  };
};
