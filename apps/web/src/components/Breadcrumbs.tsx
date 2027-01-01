"use client";

import { Fragment } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { getTournament } from "@/backend/server";

/** The pages above this one; its own name is the title right below. */
export default function Breadcrumbs({ tournamentId }: { tournamentId?: string }) {
  const { data } = useQuery({
    queryKey: ["tournament", tournamentId],
    queryFn: () => getTournament(tournamentId!),
    enabled: !!tournamentId,
    throwOnError: false,
  });
  const pages = [
    { href: "/", label: "Turniere" },
    ...(tournamentId ? [{ href: `/tournament/${tournamentId}`, label: data?.[0]?.name ?? "Turnier" }] : []),
  ];
  return (
    <nav aria-label="Brotkrumen" className="flex min-w-0 items-center gap-2 text-sm text-on-table-muted">
      {pages.map(({ href, label }, index) => (
        <Fragment key={href}>
          {index > 0 && (
            <span aria-hidden="true" className="opacity-50">
              /
            </span>
          )}
          <Link href={href} className="truncate py-2 first:shrink-0 hover:text-white hover:underline">
            {label}
          </Link>
        </Fragment>
      ))}
    </nav>
  );
}
