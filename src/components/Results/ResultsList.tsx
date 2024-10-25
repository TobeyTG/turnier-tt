import { Division, Group, Match, MatchSet, Player } from "@/types/db";
import { calculateEndScore } from "@/utils/matchUtils";

interface ResultsListProps {
  matches: [Match, Player, Player, Group, Division, MatchSet[]][] | [];
  setOpen: (value: boolean) => void;
  setSelectedMatch: (value: [Match, Player, Player, Group, Division, MatchSet[]]) => void;
}

export default function ResultsList({ matches, setOpen, setSelectedMatch }: ResultsListProps) {
  const handleDoubleClick = (id: number | undefined) => {
    const match = matches.find((match) => match[0].id === id);
    if (!match) return;
    setSelectedMatch(match);
    setOpen(true);
  };

  return (
    <div className="flex w-2/3 flex-col gap-3 p-3">
      <div className="grid grid-cols-12 gap-2 border-b-2 border-sky-500 pb-2 font-bold">
        <span>Id</span>
        <span className="col-span-2">Spieler 1</span>
        <span className="col-span-2">Spieler 2</span>
        <span>Ergebnis</span>
        <span className="col-span-2">Bälle</span>
        <span>Klasse</span>
        <span>Art</span>
        <span>Gruppe</span>
        <span>Tisch</span>
      </div>

      {matches.map((match) => (
        <div
          key={match[0].id}
          className="grid grid-cols-12 gap-2 border-b-2 border-gray-200 pb-2 hover:cursor-pointer"
          onDoubleClick={() => handleDoubleClick(match[0].id)}
        >
          <span>{match[0].id}</span>
          <span className="col-span-2">
            {match[1].first_name} {match[1].last_name}
          </span>
          <span className="col-span-2">
            {match[2].first_name} {match[2].last_name}
          </span>
          <span>
            {calculateEndScore(match[5])[0]}:{calculateEndScore(match[5])[1]}
          </span>

          <span className="col-span-2">
            {match[5].map((set) => `${set.player1_score}-${set.player2_score}`).join(", ")}
          </span>
          <span>{match[4].name}</span>
          <span>{match[4].division_type}</span>
          <span>{match[3]?.name || "ko"}</span>
          <span>{match[0].table_name}</span>
        </div>
      ))}
    </div>
  );
}
