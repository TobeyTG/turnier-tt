"use client";

import { getRunningMatches } from "@/backend/server";
import { useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { fullName, lastName } from "@/utils/format";

export default function RunningMatches({ tournamentId }: { tournamentId: string }) {
  const { data } = useQuery({
    queryKey: ["running", tournamentId],
    queryFn: () => getRunningMatches(tournamentId),
    throwOnError: false,
  });
  if (!data?.length) return null;

  return (
    <section className="mb-10">
      <h2 className="mb-3 flex items-center gap-2 font-heading text-xl font-semibold">
        <span className="size-2 animate-pulse rounded-full bg-primary motion-reduce:animate-none" aria-hidden="true" />
        An den Tischen
      </h2>
      <ul className="divide-y sm:grid sm:grid-cols-2 sm:gap-x-3 sm:gap-y-5 sm:divide-y-0 md:grid-cols-3 lg:grid-cols-4">
        {data.map((match) => (
          <li key={match.table} className="min-w-0">
            <Row {...match} />
            <div className="hidden sm:block">
              <p className="flex items-baseline justify-between gap-2">
                <span className="font-heading font-semibold">Tisch {match.table}</span>
                <span className="truncate text-xs text-muted-foreground">{match.division}</span>
              </p>
              {/* The table of the app's hall, seen from above. */}
              <div className="relative mt-1.5 grid h-24 grid-cols-2 overflow-hidden rounded-sm border-[3px] border-white bg-table text-white shadow-md ring-1 ring-black/20">
                <span className="absolute inset-x-0 top-1/2 h-px bg-white/80" />
                <span className="absolute inset-y-0 left-1/2 w-1.5 -translate-x-1/2 bg-neutral-300 shadow-[0_0_4px_rgb(0_0_0/0.5)]" />
                <TableSide player={match.player1} />
                <span className="sr-only">gegen</span>
                <TableSide player={match.player2} />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

type Running = Awaited<ReturnType<typeof getRunningMatches>>[number];

/** On a phone names in full count for more than the drawing. */
function Row({ table, division, player1, player2 }: Running) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 py-2.5 sm:hidden">
      <p className="w-9 shrink-0 text-center text-xs text-muted-foreground">
        Tisch <span className="block font-heading text-2xl leading-none font-semibold text-foreground">{table}</span>
      </p>
      <div className="min-w-28 flex-1">
        <p className="leading-snug font-medium wrap-break-word">{player1 ? fullName(player1) : "offen"}</p>
        <span className="sr-only">gegen</span>
        <p className="mt-1.5 leading-snug font-medium wrap-break-word">{player2 ? fullName(player2) : "offen"}</p>
      </div>
      <p className="ml-auto max-w-24 text-right text-xs text-muted-foreground">{division}</p>
    </div>
  );
}

function TableSide({ player }: { player: Running["player1"] }) {
  return (
    <span className="relative flex min-w-0 items-center justify-center px-1">
      <span className="max-w-full rounded-md bg-black/45 px-1 py-1 text-center leading-tight">
        <span
          className={cn(
            "line-clamp-4 font-semibold wrap-break-word hyphens-auto",
            // Teams and pairs have long names, and no first name below.
            player && (!player.first_name || player.partner) ? "text-xs" : "text-sm",
          )}
        >
          {player ? lastName(player) : "offen"}
        </span>
        {!player?.partner && <span className="block truncate text-xs text-white/85">{player?.first_name}</span>}
      </span>
    </span>
  );
}
