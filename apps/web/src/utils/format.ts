const day = new Intl.DateTimeFormat("de-DE", { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" });

/** "Sa., 9. Januar, 10:00 Uhr" from what the app sends. */
export function startOf({ date, time }: { date: string | null; time: string | null }) {
  const start = new Date(date?.slice(0, 10) ?? "");
  return [!Number.isNaN(start.getTime()) && day.format(start), time && `${time}\u00a0Uhr`].filter(Boolean).join(", ");
}

/** A team has only a last name. */
export const fullName = (player: { first_name: string; last_name: string }) =>
  `${player.first_name} ${player.last_name}`.trim();

/** "Group A", "Gruppe A" and "A" all mean group A. */
export const groupLabel = (name: string) => `Gruppe ${name.replace(/^(group|gruppe)\s*/i, "")}`;
