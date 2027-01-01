const clock = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit" });
const dayAndClock = new Intl.DateTimeFormat("de-DE", { weekday: "short", hour: "2-digit", minute: "2-digit" });

export function formatTime(time: number) {
  return new Date(time).toDateString() === new Date().toDateString() ? clock.format(time) : dayAndClock.format(time);
}

export const dayFormat = new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "long" });
