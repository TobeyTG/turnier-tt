"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getTournamentPlayers } from "@/backend/server";
import { Empty, LinkList, Loading } from "@/components/Page";

export default function FindPlayer({ tournamentId }: { tournamentId: string }) {
  const [query, setQuery] = useState("");
  const { data, isLoading } = useQuery({
    queryKey: ["players", tournamentId],
    queryFn: () => getTournamentPlayers(tournamentId),
  });
  if (isLoading) return <Loading />;

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const found = words.length
    ? (data ?? [])
        .filter((p) => words.every((w) => `${p.first_name} ${p.last_name} ${p.club ?? ""}`.toLowerCase().includes(w)))
        .toSorted((a, b) => a.last_name.localeCompare(b.last_name, "de"))
        .slice(0, 20)
    : [];
  return (
    <>
      <input
        type="search"
        autoFocus
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Name oder Verein"
        aria-label="Spieler suchen"
        className="mb-4 h-11 w-full rounded-md border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      {words.length > 0 &&
        (found.length ? (
          // A full page load: Safari takes the address the page was loaded with for the home screen icon.
          <LinkList
            reload
            items={found.map((p) => ({
              href: `/tournament/${tournamentId}/spieler/${encodeURIComponent(p.id)}`,
              label: `${p.first_name} ${p.last_name}`,
              meta: p.club,
            }))}
          />
        ) : (
          <Empty title="Niemand gefunden" />
        ))}
    </>
  );
}
