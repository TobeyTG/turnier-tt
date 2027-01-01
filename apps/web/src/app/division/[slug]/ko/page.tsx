"use client";
import { getKoMatchesByDivisionID } from "@/backend/server";
import { useQuery } from "@tanstack/react-query";
import { Empty, Loading } from "@/components/Page";
import Bracket from "@/components/Bracket";
import MatchCard from "@/components/MatchCard";
import { roundLabel } from "@/utils/matchUtils";
import { useParams } from "next/navigation";

export default function Page() {
  const params = useParams<{ slug: string }>();
  const matchesQuery = useQuery({
    queryKey: ["ko", params.slug],
    queryFn: () => getKoMatchesByDivisionID(params.slug),
  });

  if (matchesQuery.isPending) return <Loading />;
  if (!matchesQuery.data?.length)
    return <Empty title="Noch keine KO-Runde">Der KO-Baum erscheint, sobald die KO-Runde ausgelost ist.</Empty>;

  const matches = matchesQuery.data;
  const place = (m: (typeof matches)[number]) => m.match.place ?? 1;
  // The main bracket; matches with a higher place belong to the brackets for the places below.
  const main = matches.filter((m) => place(m) === 1 && !m.match.bracket);
  const losers = matches.filter((m) => m.match.bracket === "losers");
  const final = matches.filter((m) => m.match.bracket === "final");
  const rematch = matches.filter((m) => m.match.bracket === "rematch" && !(m.match.done && !m.player2));
  const finals = [...final, ...rematch];
  const double = finals.length > 0;
  const placements = [
    ...Map.groupBy(
      matches.filter((m) => place(m) > 1),
      place,
    ),
  ]
    .toSorted(([a], [b]) => a - b)
    // Byes can leave a bracket with nobody to play for it.
    .filter(([, bracket]) =>
      bracket.some((m) => m.match.parent_match_id === null && (!m.match.done || m.player1 || m.player2)),
    );

  return (
    <div className="flex flex-col gap-10">
      <Bracket
        matches={main}
        label={(index, rounds) => (double ? "Hauptrunde · " : "") + roundLabel(index + 1, rounds)}
      />
      {losers.length > 0 && (
        <Bracket
          matches={losers}
          label={(index, rounds) =>
            index === rounds - 1 ? "Verliererrunde · Finale" : `Verliererrunde · Runde ${index + 1}`
          }
        />
      )}
      {double && (
        <div className="flex flex-wrap gap-8">
          {finals.map((match) => (
            <div key={match.match.id} className="w-60">
              <h2 className="mb-3 text-sm font-medium text-muted-foreground">
                {match.match.bracket === "final"
                  ? "Finale"
                  : match.match.done || match.player2
                    ? "Finale, Rückspiel"
                    : "Rückspiel, falls nötig"}
              </h2>
              <MatchCard {...match} />
            </div>
          ))}
        </div>
      )}
      {placements.length > 0 && (
        <div className="flex flex-wrap items-start gap-x-12 gap-y-8">
          {placements.map(([place, matches]) => (
            <Bracket
              key={place}
              matches={matches}
              label={(index, rounds) =>
                index === rounds - 1 ? `Spiel um Platz ${place}` : `Platz ${place}+ · Runde ${index + 1}`
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
