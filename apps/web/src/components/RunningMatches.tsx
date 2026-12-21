"use client";

import { getRunningMatches } from "@/backend/server";
import { useQuery } from "@tanstack/react-query";

const name = (player?: { first_name: string; last_name: string }) =>
  player ? `${player.first_name} ${player.last_name}` : "offen";

/** Who plays at which table right now. Shown only while something is running. */
export default function RunningMatches({ tournamentId }: { tournamentId: string }) {
  const { data } = useQuery({
    queryKey: ["running", tournamentId],
    queryFn: () => getRunningMatches(tournamentId),
  });
  if (!data?.length) return null;

  return (
    <section className="mb-8">
      <h2 className="mb-3 flex items-center gap-2 font-heading text-lg font-semibold">
        <span className="size-2 animate-pulse rounded-full bg-primary" aria-hidden="true" />
        An den Tischen
      </h2>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {data.map((match) => (
          <li key={match.table} className="flex items-center gap-3 rounded-lg border px-3 py-2 text-sm">
            <span className="grid size-9 shrink-0 place-items-center rounded-md bg-muted font-heading font-semibold tabular-nums">
              {match.table}
            </span>
            <span className="min-w-0">
              <span className="block truncate font-medium">
                {name(match.player1)} – {name(match.player2)}
              </span>
              <span className="block truncate text-xs text-muted-foreground">{match.division}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
