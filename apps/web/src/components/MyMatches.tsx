"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { getPlayerMatches } from "@/backend/server";
import Breadcrumbs from "@/components/Breadcrumbs";
import CallNotice from "@/components/CallNotice";
import { Empty, Loading, NotFound, PageHeader } from "@/components/Page";
import TeamGames from "@/components/TeamGames";
import { fullName } from "@/utils/format";
import { setNotation } from "@/utils/matchUtils";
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
  const { data, isPending } = useQuery({
    queryKey: ["player-matches", tournamentId, playerId],
    queryFn: () => getPlayerMatches(tournamentId, playerId),
  });
  useEffect(() => {
    localStorage.setItem(myPlayerKey(tournamentId), playerId);
  }, [tournamentId, playerId]);

  if (isPending) return <Loading page />;
  if (!data) return <NotFound />;

  const isTeam = !data.player.first_name;
  const running = data.matches.filter((m) => !m.match.done && m.match.table_name);
  const complete = data.matches.flatMap(({ player1, player2, ...m }) =>
    player1 && player2 ? [{ ...m, player1, player2 }] : [],
  );
  const next = complete.filter((m) => !m.match.done && !m.match.table_name);
  const played = complete.filter((m) => m.match.done);
  const section = (title: string, list: typeof complete) =>
    list.length > 0 && (
      <section className="mb-8">
        <h2 className="mb-3 font-heading text-xl font-semibold">{title}</h2>
        <ul className="divide-y border-t">
          {list.map(({ match, division, player1, player2, sets, games }) => {
            const won = sets.filter((x) => x.player1_score > x.player2_score).length;
            const details = match.walkover ? "kampflos" : !games.length && setNotation(sets);
            return (
              <li key={match.id} className="py-2.5">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 wrap-break-word">
                    <span className={match.winner === player1.id ? "font-semibold" : undefined}>
                      {fullName(player1)}
                    </span>
                    {" – "}
                    <span className={match.winner === player2.id ? "font-semibold" : undefined}>
                      {fullName(player2)}
                    </span>
                  </span>
                  {match.done && (
                    <span className="shrink-0 font-semibold tabular-nums">
                      {won}:{sets.length - won}
                    </span>
                  )}
                </div>
                <p className="text-sm text-muted-foreground tabular-nums">
                  {[division, details].filter(Boolean).join(" · ")}
                </p>
                <TeamGames games={games} />
              </li>
            );
          })}
        </ul>
      </section>
    );

  return (
    <>
      <PageHeader
        breadcrumbs={<Breadcrumbs tournamentId={tournamentId} />}
        title={fullName(data.player)}
        description={
          <>
            {data.player.club && `${data.player.club} · `}
            <Link
              href={`/tournament/${tournamentId}/spieler`}
              className="-my-3 inline-block py-3 underline underline-offset-2 hover:text-white"
            >
              {isTeam ? "Andere Mannschaft?" : "Nicht du?"}
            </Link>
          </>
        }
      />
      <div className="max-w-md">
        {running.map((m) => (
          <div key={m.match.id} className="mb-6">
            <div className="mb-2 rounded-xl bg-primary px-4 py-3 text-primary-foreground">
              <p className="font-heading text-2xl font-semibold">Tisch {m.match.table_name}</p>
              <p className="text-sm">
                {isTeam ? "Ihr seid" : "Du bist"} dran · {m.division}
              </p>
              {m.player1 && m.player2 && (
                <p className="mt-2 font-medium">
                  {fullName(m.player1)} – {fullName(m.player2)}
                </p>
              )}
            </div>
            <TeamGames games={m.games} />
          </div>
        ))}
        <CallNotice
          playerId={playerId}
          pushKey={pushKey}
          calls={running.map((m) => ({ id: m.match.id, table: m.match.table_name!, division: m.division }))}
        />
        {section("Als Nächstes", next)}
        {section("Gespielt", played)}
        {data.matches.length === 0 && <Empty title="Noch keine Spiele">Sobald ausgelost ist, stehen sie hier.</Empty>}
      </div>
    </>
  );
}
