export type Box = { left: number; top: number; width: number; height: number };
export type Point = { x: number; y: number };
export type Arrow = "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown";

/** Larger targets, like a list of players, are aimed at where the pointer already is, not in their middle. */
const TALL = 200;

export const isInside = ({ x, y }: Point, box: Box) =>
  x >= box.left && x <= box.left + box.width && y >= box.top && y <= box.top + box.height;

/** Turned so that the arrow points along x, away from 0. */
function turned(arrow: Arrow, { left, top, width, height }: Box) {
  if (arrow === "ArrowRight") return { near: left, from: top, to: top + height };
  if (arrow === "ArrowLeft") return { near: -(left + width), from: top, to: top + height };
  if (arrow === "ArrowDown") return { near: top, from: left, to: left + width };
  return { near: -(top + height), from: left, to: left + width };
}

/** The target an arrow key leads to: the nearest one on that side, straight ahead before off to the side. */
export function nextTarget<T extends { box: Box }>(from: Point, arrow: Arrow, targets: T[]): T | undefined {
  const here = turned(arrow, { left: from.x, top: from.y, width: 0, height: 0 });
  const distance = ({ box }: T) => {
    const there = turned(arrow, box);
    const aside = Math.max(there.from - here.from, here.from - there.to, 0);
    return there.near - here.near + 3 * aside;
  };
  return targets
    .filter(({ box }) => turned(arrow, box).near >= here.near - 1 && !isInside(from, box))
    .toSorted((a, b) => distance(a) - distance(b))[0];
}

const along = (at: number, start: number, size: number) =>
  size > TALL ? Math.min(Math.max(at, start + 30), start + size - 30) : start + size / 2;

/** Where on the target the dragged card goes. */
export const aimAt = (from: Point, { left, top, width, height }: Box): Point => ({
  x: along(from.x, left, width),
  y: along(from.y, top, height),
});
