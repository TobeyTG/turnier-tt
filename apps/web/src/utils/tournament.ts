export function calculateAverageTTR(players: { ttr: number }[]) {
  const sum = players.reduce((acc, player) => acc + player.ttr, 0);
  return Math.round(sum / players.length);
}
