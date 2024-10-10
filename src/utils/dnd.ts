import { Active, Collision, DroppableContainer, rectIntersection } from "@dnd-kit/core";
import { RectMap } from "@dnd-kit/core/dist/store/types";
import { Coordinates, ClientRect } from "@dnd-kit/core/dist/types";

export declare type CollisionDetectionArgs = {
  active: Active;
  collisionRect: ClientRect;
  droppableRects: RectMap;
  droppableContainers: DroppableContainer[];
  pointerCoordinates: Coordinates | null;
};

export const fixCursorSnapOffset = (args: CollisionDetectionArgs): Collision[] => {
  if (!args.pointerCoordinates) {
    return rectIntersection(args);
  }
  const { x, y } = args.pointerCoordinates;
  const { width, height } = args.collisionRect;
  const updated = {
    ...args,
    collisionRect: {
      width,
      height,
      bottom: y + height / 2,
      left: x - width / 2,
      right: x + width / 2,
      top: y - height / 2,
    },
  };
  return rectIntersection(updated);
};
