"use client";

import type { ReactNode } from "react";
import { getDivision } from "@/backend/server";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { redirect, useParams, usePathname } from "next/navigation";
import Breadcrumbs from "@/components/Breadcrumbs";
import { Loading, NotFound, PageHeader } from "@/components/Page";
import { cn } from "@/lib/utils";

const tabs = [
  { path: "groups", label: "Gruppen" },
  { path: "ko", label: "KO-Runde" },
  { path: "players", label: "Teilnehmer" },
];

export default function DivisionLayout({ children }: { children: ReactNode }) {
  const { slug } = useParams<{ slug: string }>();
  const pathname = usePathname();
  const division = useQuery({ queryKey: ["divisions", slug], queryFn: () => getDivision(slug) });

  if (division.isPending) return <Loading page="title" />;
  if (!division.data) return <NotFound />;

  const { koOnly } = division.data;
  if (koOnly && pathname === `/division/${slug}/groups`) redirect(`/division/${slug}/ko`);
  return (
    <>
      <PageHeader title={division.data.name} breadcrumbs={<Breadcrumbs tournamentId={division.data.tournament_id} />} />
      <nav aria-label="Spielklasse" className="mb-6 flex flex-wrap gap-x-6 border-b">
        {tabs.slice(koOnly ? 1 : 0).map((tab) => {
          const href = `/division/${slug}/${tab.path}`;
          const active = pathname === href;
          return (
            <Link
              key={tab.path}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "-mb-px border-b-2 py-2.5 text-sm font-medium transition-colors",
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
