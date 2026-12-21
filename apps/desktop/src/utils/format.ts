const dateFormat = new Intl.DateTimeFormat("de-DE", {
  weekday: "short",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export function formatDate(value: string | null | undefined): string {
  return value ? dateFormat.format(new Date(value)) : "–";
}

type Named = { first_name: string; last_name: string } | null | undefined;
type Rated = { club: string | null; ttr: number };

/** "Boll, Timo"; a doubles pair is "Boll / Ovtcharov". */
export function playerName(player: Named, partner?: Named): string {
  if (!player) return "offen";
  if (partner) return `${player.last_name} / ${partner.last_name}`;
  return player.first_name ? `${player.last_name}, ${player.first_name}` : player.last_name;
}

/** Club and TTR line of a player or pair; pairs count both TTRs. */
export function entryMeta(player: Rated, partner?: Rated | null): string {
  const club =
    partner && partner.club !== player.club
      ? `${player.club ?? "–"} / ${partner.club ?? "–"}`
      : (player.club ?? "ohne Verein");
  return `${club} · ${player.ttr + (partner?.ttr ?? 0)}`;
}

/** "Group A", "Gruppe A" and "A" all mean group A. */
export const groupLetter = (name: string) => name.replace(/^(group|gruppe)\s*/i, "");
export const groupLabel = (name: string) => `Gruppe ${groupLetter(name)}`;
