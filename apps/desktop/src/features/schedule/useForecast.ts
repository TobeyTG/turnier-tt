import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useNow } from "@/hooks/useNow";
import { divisionsQuery, finishedMatchesQuery, openMatchesQuery, tournamentQuery } from "@/queries";
import { forecast } from "./forecast";

const clock = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit" });
const dayAndClock = new Intl.DateTimeFormat("de-DE", { weekday: "short", hour: "2-digit", minute: "2-digit" });

export function useForecast() {
  const { data: tournament } = useSuspenseQuery(tournamentQuery);
  const { data: divisions } = useSuspenseQuery(divisionsQuery);
  const { data: open } = useSuspenseQuery(openMatchesQuery);
  const { data: finished } = useSuspenseQuery(finishedMatchesQuery);
  const now = useNow(60_000);
  return useMemo(
    () => forecast(open, finished, divisions, tournament.table_number || 10, now),
    [open, finished, divisions, tournament.table_number, now],
  );
}

export function formatTime(time: number) {
  return new Date(time).toDateString() === new Date().toDateString() ? clock.format(time) : dayAndClock.format(time);
}
