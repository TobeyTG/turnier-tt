const day = new Intl.DateTimeFormat("de-DE", { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" });

/** "Sa., 9. Januar, 10:00 Uhr" from what the app sends. */
export function startOf({ date, time }: { date: string | null; time: string | null }) {
  const start = new Date(date?.slice(0, 10) ?? "");
  return [!Number.isNaN(start.getTime()) && day.format(start), time && `${time}\u00a0Uhr`].filter(Boolean).join(", ");
}

// Never starts a line.
const slash = "\u00a0/ ";

type Named = { first_name: string; last_name: string; partner?: Named };

/** A team has only a last name; a pair has both names. */
export const fullName = (player: Named): string =>
  [`${player.first_name} ${player.last_name}`.trim(), player.partner && fullName(player.partner)]
    .filter(Boolean)
    .join(slash);

export const lastName = (player: Named) => [player, player.partner].flatMap((p) => p?.last_name ?? []).join(slash);

type Rated = { ttr: number; club: string | null; partner?: Rated };

/** A pair counts both, as in the app. */
export const totalTtr = ({ ttr, partner }: Rated) => ttr + (partner?.ttr ?? 0);

export const clubs = ({ club, partner }: Rated) => [...new Set([club, partner?.club])].filter(Boolean).join(slash);

/** "Group A", "Gruppe A" and "A" all mean group A. */
export const groupLabel = (name: string) => `Gruppe ${name.replace(/^(group|gruppe)\s*/i, "")}`;
