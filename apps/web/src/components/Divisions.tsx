"use client";

import { fetchDivisions, getTournament } from "@/backend/server";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import Breadcrumbs from "@/components/Breadcrumbs";
import { Empty, LinkList, Loading, NotFound, PageHeader } from "@/components/Page";
import { button } from "@/components/ui/button";
import RunningMatches from "@/components/RunningMatches";
import MyMatchesLink from "@/components/MyMatchesLink";
import { startOf } from "@/utils/format";

export default function Divisions({ id }: { id: string }) {
  const divisionsQuery = useQuery({
    queryKey: ["divisions", id],
    queryFn: () => fetchDivisions(id),
  });
  const tournamentQuery = useQuery({
    queryKey: ["tournament", id],
    queryFn: () => getTournament(id),
  });

  if (tournamentQuery.isPending || divisionsQuery.isPending) return <Loading page rows={6} />;
  const tournament = tournamentQuery.data?.[0];
  if (!tournament) return <NotFound />;

  const divisions = divisionsQuery.data ?? [];
  return (
    <>
      <PageHeader title={tournament.name} description={tournament.place} breadcrumbs={<Breadcrumbs />} />
      <div className="mb-10 flex flex-wrap gap-3 *:flex-1 sm:*:flex-none">
        <MyMatchesLink tournamentId={id} />
        {tournament.self_scoring && (
          <Link href={`/tournament/${id}/melden`} className={button({ variant: "outline" })}>
            Ergebnis melden
          </Link>
        )}
      </div>
      <RunningMatches tournamentId={id} />
      <h2 className="mb-3 font-heading text-xl font-semibold">Spielklassen</h2>
      {divisions.length ? (
        <LinkList
          items={divisions.map((division) => ({
            href: `/division/${division.id}`,
            label: division.name,
            meta: startOf(division),
          }))}
        />
      ) : (
        <Empty title="Noch keine Spielklassen" />
      )}
    </>
  );
}
