"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { getPlayerMatches } from "@/backend/server";
import CallNotice from "@/components/CallNotice";
import MatchCard from "@/components/MatchCard";
import { Empty, Loading, NotFound, PageHeader } from "@/components/Page";
import { myPlayerKey } from "@/utils/me";

/** One player's day: where they play now, what comes next, what they played. */
export default function MyMatches({
  tournamentId,
  playerId,
  pushKey,
}: {
  tournamentId: string;
  playerId: string;
  pushKey?: string;
}) {
  const { data, isLoading } = useQuery({
    queryKey: ["player-matches", tournamentId, playerId],
    queryFn: () => getPlayerMatches(tournamentId, playerId),
  });
  useEffect(() => {
    localStorage.setItem(myPlayerKey(tournamentId), playerId);
  }, [tournamentId, playerId]);

  if (isLoading) return <Loading />;
  if (!data) return <NotFound />;

  const running = data.matches.filter((m) => !m.match.done && m.match.table_name);
  const next = data.matches.filter((m) => !m.match.done && !m.match.table_name && m.player1 && m.player2);
  const played = data.matches.filter((m) => m.match.done && m.player1 && m.player2);
  const section = (title: string, list: typeof data.matches) =>
    list.length > 0 && (
      <section className="mb-8">
        <h2 className="mb-3 font-heading text-lg font-semibold">{title}</h2>
        <ul className="space-y-3">
          {list.map((m) => (
            <li key={m.match.id}>
              <p className="mb-1 text-xs text-muted-foreground">{m.division}</p>
              <MatchCard match={m.match} player1={m.player1} player2={m.player2} sets={m.sets} games={m.games} />
            </li>
          ))}
        </ul>
      </section>
    );

  return (
    <>
      <PageHeader
        title={`${data.player.first_name} ${data.player.last_name}`}
        description={
          <>
            {data.player.club}{" "}
            <Link href={`/tournament/${tournamentId}/spieler`} className="underline underline-offset-2">
              Nicht du?
            </Link>
          </>
        }
      />
      {running.map((m) => (
        <div key={m.match.id} className="mb-6 rounded-lg bg-primary px-4 py-3 text-primary-foreground">
          <p className="font-heading text-2xl font-semibold">Tisch {m.match.table_name}</p>
          <p className="text-sm">Du bist dran · {m.division}</p>
        </div>
      ))}
      <CallNotice
        playerId={playerId}
        pushKey={pushKey}
        calls={running.map((m) => ({ id: m.match.id, table: m.match.table_name!, division: m.division }))}
      />
      {section("Jetzt", running)}
      {section("Als Nächstes", next)}
      {section("Gespielt", played)}
      {data.matches.length === 0 && <Empty title="Noch keine Spiele">Sobald ausgelost ist, stehen sie hier.</Empty>}
    </>
  );
}
