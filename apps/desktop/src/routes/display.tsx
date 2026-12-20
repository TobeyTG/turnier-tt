import { Suspense, useEffect, useState } from "react";
import { useSuspenseQueries, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { GroupStandings } from "@/features/groups/GroupStandings";
import { Bracket } from "@/features/ko/Bracket";
import { CupTable } from "@/features/cup/CupTable";
import { cupQuery, divisionsQuery, groupsQuery, koMatchesQuery, standingsQuery } from "@/queries";
import type { Division, Group } from "@/types/db";

export const Route = createFileRoute("/display")({
  /** `?interval=20&divisions=1,3`: seconds per slide and the classes shown; every class by default. */
  validateSearch: z.object({
    interval: z.coerce.number().int().min(5).catch(20),
    divisions: z.coerce.string().optional(),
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

type Slide = { division: Division; groups?: Group[] };

/** Second screen: cycles through every Spielklasse, four groups or the bracket per slide. */
function Display() {
  const { interval, divisions: only } = Route.useSearch();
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

  const slides: Slide[] = divisions.flatMap((division, index) => {
    const groups = groupsPerDivision[index].data;
    if (division.cup_system || division.phase === "ko") return [{ division }];
    return Array.from({ length: Math.ceil(groups.length / GROUPS_PER_SLIDE) }, (_, page) => ({
      division,
      groups: groups.slice(page * GROUPS_PER_SLIDE, (page + 1) * GROUPS_PER_SLIDE),
    }));
  });
  if (slides.length === 0)
    return <div className="grid h-screen place-items-center text-2xl text-muted-foreground">Turnier-TT</div>;
  const { division, groups } = slides[slide % slides.length];

  return (
    <div className="flex h-screen flex-col bg-background p-8">
      <h1 className="mb-8 text-center font-heading text-4xl font-semibold">{division.name}</h1>
      <Suspense>
        <div className="flex-1">
          {groups ? (
            <div className="grid grid-cols-2 gap-x-14 gap-y-12">
              {groups.map((group) => (
                <GroupStandings key={group.id} group={group} qualifying={division.qualifying_places ?? 0} size="l" />
              ))}
            </div>
          ) : division.cup_system ? (
            <CupSlide divisionId={division.id} />
          ) : (
            <Bracket divisionId={division.id} />
          )}
        </div>
      </Suspense>
      <div className="mx-auto mt-8 h-1.5 w-3/5 overflow-hidden rounded-full bg-muted">
        <div
          key={slide}
          className="h-full animate-slide-progress bg-primary"
          style={{ animationDuration: `${interval}s` }}
        />
      </div>
    </div>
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
