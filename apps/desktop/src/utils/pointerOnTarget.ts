import { type CollisionDetection, pointerWithin } from "@dnd-kit/core";
import { isInside } from "./nextTarget";

/**
 * The target under the pointer, if it can be seen there. `pointerWithin` alone also finds targets
 * that are scrolled out of their container and lie, invisible, behind whatever is next to it.
 * Dragged by keyboard, the card itself points with its middle.
 */
export const pointerOnTarget: CollisionDetection = (args) => {
  const { pointerCoordinates: pointer, droppableContainers, droppableRects, collisionRect: card } = args;
  if (!pointer) {
    const middle = { x: card.left + card.width / 2, y: card.top + card.height / 2 };
    return droppableContainers.filter(({ id }) => {
      const box = droppableRects.get(id);
      return box && isInside(middle, box);
    });
  }
  const visible = document.elementsFromPoint(pointer.x, pointer.y);
  return pointerWithin(args).filter(({ id }) => {
    const node = droppableContainers.find((c) => c.id === id)?.node.current;
    return node && visible.some((element) => node.contains(element));
  });
};
