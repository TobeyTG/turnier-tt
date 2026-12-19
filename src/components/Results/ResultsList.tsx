import { MatchDetails } from "@/types/db";
import { calculateEndScore } from "@/utils/matchUtils";

interface ResultsListProps {
  matches: MatchDetails[] | [];
  setOpen: (value: boolean) => void;
  setSelectedMatch: (value: MatchDetails) => void;
}

export default function ResultsList({ matches, setOpen, setSelectedMatch }: ResultsListProps) {
  const handleDoubleClick = (id: number | undefined) => {
    const match = matches.find((match) => match.match.id === id);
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
          key={match.match.id}
          className="grid grid-cols-12 gap-2 border-b-2 border-gray-200 pb-2 hover:cursor-pointer"
          onDoubleClick={() => handleDoubleClick(match.match.id)}
        >
          <span>{match.match.id}</span>
          <span className="col-span-2">
            {match.player1?.first_name} {match.player1?.last_name}
          </span>
          <span className="col-span-2">
            {match.player2?.first_name} {match.player2?.last_name}
          </span>
          <span>
            {calculateEndScore(match.sets)[0]}:{calculateEndScore(match.sets)[1]}
          </span>

          <span className="col-span-2">
            {match.sets.map((set) => `${set.player1_score}-${set.player2_score}`).join(", ")}
          </span>
          <span>{match.division?.name}</span>
          <span>{match.division?.division_type}</span>
          <span>{match.group?.name || "ko"}</span>
          <span>{match.match.table_name}</span>
        </div>
      ))}
    </div>
  );
}
