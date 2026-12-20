/** Zoom levels of the groups board: how wide a group is, and how dense its rows are. */
export const groupSizes = {
  s: { column: "16rem", row: "py-1", name: "text-xs", meta: "hidden", numbers: "text-xs", title: "text-sm" },
  m: { column: "21rem", row: "py-1.5", name: "text-sm", meta: "text-xs", numbers: "text-sm", title: "text-base" },
  l: { column: "28rem", row: "py-2.5", name: "text-base", meta: "text-sm", numbers: "text-base", title: "text-lg" },
} as const;

export type GroupSize = keyof typeof groupSizes;
export const groupSizeOrder: GroupSize[] = ["s", "m", "l"];
