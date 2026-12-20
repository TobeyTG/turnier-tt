"use client";
import { getKoMatchesByDivisionID } from "@/backend/server";
import { cn } from "@/lib/utils";
import { Match, MatchSet, Player } from "@/types/server";
import { calcuateWinLossRatioSet } from "@/utils/matchUtils";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo } from "react";

export default function Page() {
  const params = useParams<{ slug: string }>();
  const matchesQuery = useQuery({
    queryKey: ["ko", params.slug],
    queryFn: () => getKoMatchesByDivisionID(params.slug),
  });

  if (matchesQuery.isLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-8 font-[family-name:var(--font-geist-sans)]">
        <div className="mb-8 h-8 w-3/4 animate-pulse rounded-sm bg-gray-200" />
        <div className="flex w-full flex-row flex-wrap justify-center gap-8 md:w-1/2">
          {[...Array(3)].map((_, index) => (
            <div key={index} className="h-10 w-24 animate-pulse rounded-sm bg-gray-200" />
          ))}
        </div>
      </div>
    );
  }

  if (!matchesQuery.data || matchesQuery.data.length === 0) {
    return (
      <div className="grid min-h-screen place-items-center p-8 font-[family-name:var(--font-geist-sans)]">
        <div className="space-y-4 text-center">
          <h1 className="text-4xl font-bold text-red-600">404</h1>
          <p className="text-xl">Keine Daten gefunden</p>
          <button className="rounded-md bg-green-600 p-2 font-bold text-white transition-colors duration-200 hover:bg-green-700">
            <Link href="/">Geh zur Startseite</Link>
          </button>
        </div>
      </div>
    );
  }

  const matchesSorted = matchesQuery.data.toSorted((a, b) => {
    const roundDiff = (a?.match.round ?? 0) - (b?.match.round ?? 0);
    if (roundDiff !== 0) return roundDiff;

    const tidNumA = parseInt(a.match.id.match(/^\d+/)?.[0] || "0", 10);
    const tidNumB = parseInt(b.match.id.match(/^\d+/)?.[0] || "0", 10);

    return tidNumA - tidNumB;
  });

  // The main bracket; matches with a higher place belong to the brackets for the places below.
  const main = matchesSorted.filter((m) => (m.match.place ?? 1) === 1);
  const placements = Map.groupBy(
    matchesSorted.filter((m) => (m.match.place ?? 1) > 1),
    (m) => m.match.place!,
  );
  const rounds = Math.max(...main.map((match) => match.match.round ?? 0));

  return (
    <div className="overflow-x-auto p-4">
      <h2 className="mb-4 text-2xl font-bold">KO-Baum</h2>
      <div className="flex">
        {Array.from({ length: rounds }, (_, i) => i + 1).map((round) => (
          <div key={round} className="mr-32 flex flex-col last:mr-0">
            <h3 className="mb-2 text-lg font-semibold">
              {round === rounds ? "Finale" : round === rounds - 1 ? "Halbfinale" : `Round ${round}`}
            </h3>
            <div className="flex h-full flex-col justify-around">
              {main
                .filter((match) => match.match.round === round)
                .map((match) => (
                  <MatchCard
                    key={match.match.id}
                    match={match.match}
                    player1={match.player1}
                    player2={match.player2}
                    sets={match.sets}
                  />
                ))}
            </div>
          </div>
        ))}
      </div>
      {placements.size > 0 && (
        <div className="mt-10 flex flex-wrap gap-12">
          {[...placements].map(([place, matches]) => (
            <div key={place}>
              <h3 className="mb-2 text-lg font-semibold">
                {matches.length === 1 ? `Spiel um Platz ${place}` : `Platz ${place}+`}
              </h3>
              {matches.map((match) => (
                <MatchCard
                  key={match.match.id}
                  match={match.match}
                  player1={match.player1}
                  player2={match.player2}
                  sets={match.sets}
                />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface MatchCardProps {
  match: Match;
  player1: Player;
  player2: Player;
  sets: MatchSet[];
}

function MatchCard({ match, player1, player2, sets }: MatchCardProps) {
  const winLossSet = useMemo(() => {
    if (player1 && player2) {
      return calcuateWinLossRatioSet(
        [
          {
            match: match,
            sets: sets,
            player1: player1,
            player2: player2,
            group: null,
          },
        ],
        player1.id,
      );
    }
    return [0, 0];
  }, [match, player1, player2, sets]);

  return (
    <div className="relative mb-4 last:mb-0">
      <div className="flex w-48 flex-col justify-center rounded-sm border bg-white p-2 shadow-md">
        <div
          className={cn(
            "mt-1 flex items-center justify-between",
            match.winner === player1?.id ? "bg-green-100" : match.winner === player2?.id ? "bg-red-100" : "",
          )}
        >
          <div className="max-w-fit">{player1 ? `${player1?.first_name} ${player1?.last_name}` : "TBD"}</div>
          <div className="text-sm text-gray-500">{winLossSet[0]}</div>
        </div>
        <div className="border-t"></div>
        <div
          className={cn(
            "mt-1 flex items-center justify-between",
            match.winner === player2?.id ? "bg-green-100 font-bold" : match.winner === player1?.id ? "bg-red-100" : "",
          )}
        >
          <div className="max-w-fit">{player2 ? `${player2?.first_name} ${player2?.last_name}` : "TBD"}</div>
          <div className="text-sm text-gray-500">{winLossSet[1]}</div>
        </div>
        {match.walkover && <div className="mt-1 text-xs text-gray-500">kampflos (w.o.)</div>}
      </div>
    </div>
  );
}
