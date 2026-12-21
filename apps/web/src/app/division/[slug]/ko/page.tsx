"use client";
import { getKoMatchesByDivisionID } from "@/backend/server";
import { useQuery } from "@tanstack/react-query";
import { Empty, Loading } from "@/components/Page";
import MatchCard from "@/components/MatchCard";
import { useParams } from "next/navigation";

export default function Page() {
  const params = useParams<{ slug: string }>();
  const matchesQuery = useQuery({
    queryKey: ["ko", params.slug],
    queryFn: () => getKoMatchesByDivisionID(params.slug),
  });

  if (matchesQuery.isLoading) return <Loading />;
  if (!matchesQuery.data?.length)
    return <Empty title="Noch keine KO-Runde">Der KO-Baum erscheint, sobald die KO-Runde ausgelost ist.</Empty>;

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

  const roundName = (round: number) =>
    round === rounds
      ? "Finale"
      : round === rounds - 1
        ? "Halbfinale"
        : round === rounds - 2
          ? "Viertelfinale"
          : `Runde ${round}`;

  return (
    <>
      <div className="overflow-x-auto pb-2">
        <div className="flex gap-8">
          {Array.from({ length: rounds }, (_, i) => i + 1).map((round) => (
            <div key={round} className="flex w-56 shrink-0 flex-col">
              <h2 className="mb-3 text-xs font-medium text-muted-foreground uppercase">{roundName(round)}</h2>
              <div className="flex flex-1 flex-col justify-around gap-3">
                {main
                  .filter((match) => match.match.round === round)
                  .map((match) => (
                    <MatchCard key={match.match.id} {...match} />
                  ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      {placements.size > 0 && (
        <div className="mt-10 flex flex-wrap gap-8">
          {[...placements].map(([place, matches]) => (
            <div key={place} className="w-56">
              <h2 className="mb-3 text-xs font-medium text-muted-foreground uppercase">
                {matches.length === 1 ? `Spiel um Platz ${place}` : `Platz ${place}+`}
              </h2>
              <div className="flex flex-col gap-3">
                {matches.map((match) => (
                  <MatchCard key={match.match.id} {...match} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
