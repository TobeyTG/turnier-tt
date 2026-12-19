import { getKoMatchesByDivisionId } from "@/backend/match";
import { Division, Group, Match, MatchSet, Player } from "@/types/db";
import { cn } from "@/utils/cn";
import { calcuateWinLossRatioSet } from "@/utils/matchUtils";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

interface KoTreeProps {
  selectedDivision: Division | undefined;
}

export default function KoTree({ selectedDivision }: KoTreeProps) {
  const matchesQuery = useQuery({
    queryKey: ["ko-matches", selectedDivision?.id],
    queryFn: () => (selectedDivision ? getKoMatchesByDivisionId(selectedDivision.id) : Promise.resolve([])),
    enabled: !!selectedDivision,
  });

  if (matchesQuery.isLoading) {
    return <div>Loading...</div>;
  }

  const matches = matchesQuery.data || [];
  const matchesSorted = (matches ?? []).toSorted((a, b) => (a?.[0]?.round ?? 0) - (b?.[0]?.round ?? 0));

  const rounds = Math.max(...matchesSorted.map((match) => match[0].round ?? 0));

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
              {matchesSorted
                .filter((match) => match[0].round === round)
                .map((match) => (
                  <MatchCard key={match[0].id} match={match} />
                ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

interface MatchCardProps {
  match: [Match, Player | undefined, Player | undefined, Group, Division, MatchSet[]];
}

function MatchCard({ match }: MatchCardProps) {
  const [matchData, player1, player2, group, division, matchSets] = match;

  const winLossSet = useMemo(() => {
    if (player1 && player2) {
      return calcuateWinLossRatioSet([[matchData, player1, player2, group, division, matchSets]], player1.id);
    }
    return [0, 0];
  }, [matchData, player1, player2, group, division, matchSets]);

  return (
    <div className="relative mb-4 last:mb-0">
      <div className="flex w-48 flex-col justify-center rounded border bg-white p-2 shadow-md">
        <div
          className={cn(
            "mt-1 flex items-center justify-between",
            matchData.winner === player1?.id ? "bg-green-100" : matchData.winner === player2?.id ? "bg-red-100" : "",
          )}
        >
          <div className="max-w-fit">{player1 ? `${player1?.first_name} ${player1?.last_name}` : "TBD"}</div>
          <div className="text-sm text-gray-500">{winLossSet[0]}</div>
        </div>
        <div className="border-t"></div>
        <div
          className={cn(
            "mt-1 flex items-center justify-between",
            matchData.winner === player2?.id
              ? "bg-green-100 font-bold"
              : matchData.winner === player1?.id
                ? "bg-red-100"
                : "",
          )}
        >
          <div className="max-w-fit">{player2 ? `${player2?.first_name} ${player2?.last_name}` : "TBD"}</div>
          <div className="text-sm text-gray-500">{winLossSet[1]}</div>
        </div>
      </div>
    </div>
  );
}
