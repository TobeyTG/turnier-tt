"use client";

import { fetchDivisions, getTournament } from "@/backend/server";
import { useQuery } from "@tanstack/react-query";
import { Empty, LinkList, Loading, NotFound, PageHeader } from "@/components/Page";
import RunningMatches from "@/components/RunningMatches";

export default function Divisions({ id }: { id: string }) {
  const divisionsQuery = useQuery({
    queryKey: ["divisions", id],
    queryFn: () => fetchDivisions(id),
  });
  const tournamentQuery = useQuery({
    queryKey: ["tournament", id],
    queryFn: () => getTournament(id),
  });

  if (tournamentQuery.isLoading || divisionsQuery.isLoading) return <Loading rows={6} />;
  const tournament = tournamentQuery.data?.[0];
  if (!tournament) return <NotFound />;

  const divisions = divisionsQuery.data ?? [];
  return (
    <>
      <PageHeader title={tournament.name} description={tournament.place} />
      <RunningMatches tournamentId={id} />
      <h2 className="mb-3 font-heading text-lg font-semibold">Spielklassen</h2>
      {divisions.length ? (
        <LinkList
          items={divisions.map((division) => ({
            href: `/division/${division.id}`,
            label: division.name,
            meta: [division.date, division.time].filter(Boolean).join(", "),
          }))}
        />
      ) : (
        <Empty title="Noch keine Spielklassen" />
      )}
    </>
  );
}
