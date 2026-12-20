import { Suspense, useEffect, useState } from "react";
import { useSuspenseQueries, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { GroupStandings } from "@/features/groups/GroupStandings";
import { Bracket } from "@/features/ko/Bracket";
import { divisionsQuery, groupsQuery, koMatchesQuery, standingsQuery } from "@/queries";
import type { Division, Group } from "@/types/db";

export const Route = createFileRoute("/display")({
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

const SLIDE_MS = 30_000;
const GROUPS_PER_SLIDE = 4;

type Slide = { division: Division; groups?: Group[] };

/** Second screen: cycles through every Spielklasse, four groups or the bracket per slide. */
function Display() {
  const { data: divisions } = useSuspenseQuery(divisionsQuery);
  const groupsPerDivision = useSuspenseQueries({ queries: divisions.map((d) => groupsQuery(d.id)) });
  const [slide, setSlide] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setSlide((value) => value + 1), SLIDE_MS);
    return () => clearInterval(id);
  }, []);

  const slides: Slide[] = divisions.flatMap((division, index) => {
    const groups = groupsPerDivision[index].data;
    if (division.phase === "ko") return [{ division }];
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
          ) : (
            <Bracket divisionId={division.id} />
          )}
        </div>
      </Suspense>
      <div className="mx-auto mt-8 h-1.5 w-3/5 overflow-hidden rounded-full bg-muted">
        <div key={slide} className="h-full animate-slide-progress bg-primary" />
      </div>
    </div>
  );
}
