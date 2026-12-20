const dateFormat = new Intl.DateTimeFormat("de-DE", {
  weekday: "short",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export function formatDate(value: string | null | undefined): string {
  return value ? dateFormat.format(new Date(value)) : "–";
}

export function playerName(player: { first_name: string; last_name: string } | null | undefined): string {
  return player ? `${player.last_name}, ${player.first_name}` : "offen";
}
