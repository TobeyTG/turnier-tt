import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useNow } from "@/hooks/useNow";
import { divisionsQuery, finishedMatchesQuery, hallTablesQuery, openMatchesQuery, tournamentQuery } from "@/queries";
import { forecast } from "../lib/forecast";

export function useForecast() {
  const { data: tournament } = useSuspenseQuery(tournamentQuery);
  const { data: divisions } = useSuspenseQuery(divisionsQuery);
  const { data: open } = useSuspenseQuery(openMatchesQuery);
  const { data: finished } = useSuspenseQuery(finishedMatchesQuery);
  const { data: hallTables } = useSuspenseQuery(hallTablesQuery);
  const now = useNow(60_000);
  return useMemo(
    () =>
      forecast(
        open,
        finished,
        divisions,
        tournament.table_number || 10,
        now,
        new Set(hallTables.filter((t) => t.locked).map((t) => t.number)),
      ),
    [open, finished, divisions, tournament.table_number, hallTables, now],
  );
}
