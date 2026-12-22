"use client";

import { useEffect, useReducer, useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { getPlayerMatches } from "@/backend/server";
import MatchCard from "@/components/MatchCard";
import { Empty, Loading, NotFound, PageHeader } from "@/components/Page";
import { myPlayerKey } from "@/utils/me";

const noSubscription = () => () => {};

/** One player's day: where they play now, what comes next, what they played. Calls notify. */
export default function MyMatches({ tournamentId, playerId }: { tournamentId: string; playerId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["player-matches", tournamentId, playerId],
    queryFn: () => getPlayerMatches(tournamentId, playerId),
  });
  // Re-read after asking: the browser has no event for a changed permission.
  const [, asked] = useReducer((n: number) => n + 1, 0);
  const permission = useSyncExternalStore(
    noSubscription,
    () => ("Notification" in window ? Notification.permission : "unsupported"),
    () => "unsupported",
  );
  const called = useRef<Set<string> | undefined>(undefined);

  useEffect(() => {
    localStorage.setItem(myPlayerKey(tournamentId), playerId);
  }, [tournamentId, playerId]);

  useEffect(() => {
    if (!data) return;
    const now = data.matches.filter((m) => !m.match.done && m.match.table_name);
    // The first load only remembers; a call after that is news.
    if (called.current && permission === "granted")
      for (const m of now.filter((m) => !called.current!.has(m.match.id))) {
        const note = new Notification(`Tisch ${m.match.table_name}: du bist dran`, { body: m.division });
        note.addEventListener("click", () => window.focus());
      }
    called.current = new Set(now.map((m) => m.match.id));
  }, [data, permission]);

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
      {permission === "default" && (
        <button
          type="button"
          onClick={async () => {
            await Notification.requestPermission();
            asked();
          }}
          className="mb-8 h-11 w-full rounded-md border font-medium"
        >
          Benachrichtigen, wenn ich aufgerufen werde
        </button>
      )}
      {permission === "granted" && (
        <p className="mb-8 text-sm text-muted-foreground">
          Du bekommst eine Nachricht, sobald du an einen Tisch gerufen wirst. Lass die Seite dafür geöffnet.
        </p>
      )}
      {section("Jetzt", running)}
      {section("Als Nächstes", next)}
      {section("Gespielt", played)}
      {data.matches.length === 0 && <Empty title="Noch keine Spiele">Sobald ausgelost ist, stehen sie hier.</Empty>}
    </>
  );
}
