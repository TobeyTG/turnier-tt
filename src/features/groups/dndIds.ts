export function draggedPlayerId(id: string | number): number | undefined {
  const [kind, value] = String(id).split("-");
  return kind === "player" ? Number(value) : undefined;
}

export function droppedGroupId(id: string | number | undefined): number | undefined {
  const [kind, value] = String(id ?? "").split("-");
  return kind === "group" ? Number(value) : undefined;
}
