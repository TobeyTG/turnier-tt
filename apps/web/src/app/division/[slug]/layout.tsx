"use client";

import type { ReactNode } from "react";
import { getDivision, getTournament } from "@/backend/server";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { Loading, NotFound, PageHeader } from "@/components/Page";
import { cn } from "@/lib/utils";

const tabs = [
  { path: "groups", label: "Gruppen" },
  { path: "ko", label: "KO-Runde" },
  { path: "players", label: "Teilnehmer" },
];

/** Title, way back to the tournament and the tabs of one Spielklasse. */
export default function DivisionLayout({ children }: { children: ReactNode }) {
  const { slug } = useParams<{ slug: string }>();
  const pathname = usePathname();
  const division = useQuery({ queryKey: ["divisions", slug], queryFn: () => getDivision(slug) });
  const tournamentId = division.data?.tournament_id;
  const tournament = useQuery({
    queryKey: ["tournament", tournamentId],
    queryFn: () => getTournament(tournamentId!),
    enabled: !!tournamentId,
  });

  if (division.isLoading) return <Loading />;
  if (!division.data) return <NotFound />;
  const name = tournament.data?.[0]?.name;

  return (
    <>
      {tournamentId && (
        <Link
          href={`/tournament/${tournamentId}`}
          className="mb-2 inline-block text-sm text-muted-foreground hover:text-foreground"
        >
          ← {name ?? "Turnier"}
        </Link>
      )}
      <PageHeader title={division.data.name} />
      <nav className="mb-6 flex gap-1 border-b">
        {tabs.map((tab) => {
          const href = `/division/${slug}/${tab.path}`;
          const active = pathname === href;
          return (
            <Link
              key={tab.path}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
      {children}
    </>
  );
}
