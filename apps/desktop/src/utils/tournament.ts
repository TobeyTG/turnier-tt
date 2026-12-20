export function calculateGroupSizes(players: number, groups: number): string {
  if (players === 0 || groups === 0) return "0x 0er";
  const baseSize = Math.floor(players / groups);
  const extraPlayers = players % groups;
  const sizes: [number, number][] = [
    [baseSize, groups - extraPlayers],
    [baseSize + 1, extraPlayers],
  ];
  return sizes
    .filter(([, count]) => count > 0)
    .map(([size, count]) => `${count}x ${size}er`)
    .join(" ");
}
