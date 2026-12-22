import { Suspense, useEffect, useState } from "react";
import { useSuspenseQueries, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { GroupStandings } from "@/features/groups/GroupStandings";
import { Bracket } from "@/features/ko/Bracket";
import { CupTable } from "@/features/cup/CupTable";
import {
  cupQuery,
  divisionMatchesQuery,
  divisionsQuery,
  groupsQuery,
  koMatchesQuery,
  openMatchesQuery,
  participantsQuery,
  standingsQuery,
  tournamentQuery,
} from "@/queries";
import { stageLabel } from "@/features/matches/status";
import { playerName } from "@/utils/format";
import type { Division, Group } from "@/types/db";

export const Route = createFileRoute("/display")({
  /**
   * `?interval=20&divisions=1,3&tables=1`: seconds per slide, the classes shown (every class by
   * default) and whether a slide shows the tables in use.
   */
  validateSearch: z.object({
    interval: z.coerce.number().int().min(5).catch(20),
    divisions: z.coerce.string().optional(),
    tables: z.coerce.boolean().catch(false),
  }),
  loader: async ({ context: { queryClient } }) => {
    const divisions = await queryClient.query(divisionsQuery);
    const groups = await Promise.all(divisions.map((d) => queryClient.query(groupsQuery(d.id))));
    await Promise.all([
      ...groups.flat().map((group) => queryClient.query(standingsQuery(group.id))),
      ...divisions.map((d) => queryClient.query(koMatchesQuery(d.id))),
    ]);
  },
  component: Display,
});

const GROUPS_PER_SLIDE = 4;

const ENTRIES_PER_SLIDE = 45;

/** `entries`: a class not drawn yet shows who is registered, one page of them. */
type Slide = { division: Division; groups?: Group[]; entries?: number } | "tables";

function Display() {
  const { interval, divisions: only, tables } = Route.useSearch();
  const shown = only?.split(",").map(Number);
  const { data: divisions } = useSuspenseQuery({
    ...divisionsQuery,
    select: (all) => (shown ? all.filter((d) => shown.includes(d.id)) : all),
  });
  const groupsPerDivision = useSuspenseQueries({ queries: divisions.map((d) => groupsQuery(d.id)) });
  const [slide, setSlide] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setSlide((value) => value + 1), interval * 1000);
    return () => clearInterval(id);
  }, [interval]);

  const matchesPerDivision = useSuspenseQueries({ queries: divisions.map((d) => divisionMatchesQuery(d.id)) });
  const participantsPerDivision = useSuspenseQueries({ queries: divisions.map((d) => participantsQuery(d.id)) });

  const slides: Slide[] = divisions.flatMap((division, index): Slide[] => {
    const groups = groupsPerDivision[index].data;
    if (groups.length === 0 && matchesPerDivision[index].data.length === 0) {
      const count = participantsPerDivision[index].data.length;
      return Array.from({ length: Math.ceil(count / ENTRIES_PER_SLIDE) }, (_, page) => ({
        division,
        entries: page,
      }));
    }
    if (division.system !== "groups_ko" && division.system !== "groups") return [{ division }];
    if (division.system === "groups_ko" && division.phase === "ko") return [{ division }];
    return Array.from({ length: Math.ceil(groups.length / GROUPS_PER_SLIDE) }, (_, page) => ({
      division,
      groups: groups.slice(page * GROUPS_PER_SLIDE, (page + 1) * GROUPS_PER_SLIDE),
    }));
  });
  if (tables) slides.push("tables");
  if (slides.length === 0)
    return <div className="grid h-screen place-items-center text-2xl text-muted-foreground">Turnier-TT</div>;
  const current = slides[slide % slides.length];
  const progress = (
    <div className="mx-auto mt-8 h-1.5 w-3/5 overflow-hidden rounded-full bg-muted">
      <div
        key={slide}
        className="h-full animate-slide-progress bg-primary"
        style={{ animationDuration: `${interval}s` }}
      />
    </div>
  );
  if (current === "tables")
    return (
      <div className="flex h-screen flex-col bg-background p-8">
        <h1 className="mb-8 text-center font-heading text-4xl font-semibold">Tische</h1>
        <Suspense>
          <TablesSlide />
        </Suspense>
        {progress}
      </div>
    );
  const { division, groups, entries } = current;

  return (
    <div className="flex h-screen flex-col bg-background p-8">
      <h1 className="mb-8 text-center font-heading text-4xl font-semibold">{division.name}</h1>
      <Suspense>
        <div className="flex-1">
          {entries !== undefined ? (
            <EntriesSlide divisionId={division.id} page={entries} />
          ) : groups ? (
            <>
              <div className="grid grid-cols-2 gap-x-14 gap-y-12">
                {groups.map((group) => (
                  <GroupStandings key={group.id} group={group} qualifying={division.qualifying_places ?? 0} size="l" />
                ))}
              </div>
              <NextMatches divisionId={division.id} />
            </>
          ) : division.system === "cup" ? (
            <CupSlide divisionId={division.id} />
          ) : (
            <Bracket divisionId={division.id} />
          )}
        </div>
      </Suspense>
      {progress}
    </div>
  );
}

function EntriesSlide({ divisionId, page }: { divisionId: number; page: number }) {
  const { data: participants } = useSuspenseQuery(participantsQuery(divisionId));
  const shown = participants
    .toSorted((a, b) => a.player.last_name.localeCompare(b.player.last_name, "de"))
    .slice(page * ENTRIES_PER_SLIDE, (page + 1) * ENTRIES_PER_SLIDE);
  return (
    <section aria-label="Meldeliste" className="text-lg">
      <p className="mb-6 text-center text-muted-foreground">{participants.length} Meldungen</p>
      <ul className="grid grid-flow-col grid-cols-3 grid-rows-15 gap-x-10 gap-y-1">
        {shown.map((p) => (
          <li key={p.player.id} className="flex justify-between gap-3">
            <span className="truncate font-medium">{playerName(p.player, p.partner ?? undefined)}</span>
            <span className="truncate text-muted-foreground">{p.player.club}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CupSlide({ divisionId }: { divisionId: number }) {
  const { data: cup } = useSuspenseQuery(cupQuery(divisionId));
  return (
    <div className="mx-auto max-w-5xl text-lg">
      <p className="mb-4 text-center text-muted-foreground">
        Runde {cup.round} von {cup.rounds}
      </p>
      <CupTable rows={cup.standings} />
    </div>
  );
}

function TablesSlide() {
  const [{ data: tournament }, { data: open }] = useSuspenseQueries({ queries: [tournamentQuery, openMatchesQuery] });
  const tables = Array.from({ length: tournament.table_number || 10 }, (_, index) => String(index + 1));
  return (
    <div className="grid flex-1 auto-rows-min grid-cols-4 gap-4 text-lg">
      {tables.map((table) => {
        const match = open.find((m) => m.match.table_name === table);
        return (
          <div key={table} aria-label={`Tisch ${table}`} className="rounded-xl border p-4">
            <div className="text-sm text-muted-foreground">Tisch {table}</div>
            {match ? (
              <>
                <div className="truncate font-medium">{playerName(match.player1, match.partner1)}</div>
                <div className="truncate font-medium">{playerName(match.player2, match.partner2)}</div>
                <div className="truncate text-sm text-muted-foreground">{match.division?.name}</div>
              </>
            ) : (
              <div className="text-muted-foreground">frei</div>
            )}
          </div>
        );
      })}
    </div>
  );
}

const NEXT_MATCHES = 4;

function NextMatches({ divisionId }: { divisionId: number }) {
  const { data: open } = useSuspenseQuery(openMatchesQuery);
  const next = open
    .filter((m) => m.match.division_id === divisionId && !m.match.table_name && m.player1 && m.player2)
    .toSorted((a, b) => (a.match.round ?? 0) - (b.match.round ?? 0) || a.match.id - b.match.id)
    .slice(0, NEXT_MATCHES);
  if (next.length === 0) return null;
  return (
    <section aria-label="Nächste Spiele" className="mt-10 text-lg">
      <h2 className="mb-2 font-heading font-semibold">Nächste Spiele</h2>
      <ul className="grid grid-cols-2 gap-x-14 gap-y-1">
        {next.map((m) => (
          <li key={m.match.id} className="flex justify-between gap-4">
            <span className="truncate">
              {playerName(m.player1, m.partner1)} – {playerName(m.player2, m.partner2)}
            </span>
            <span className="shrink-0 text-muted-foreground">{stageLabel(m)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
