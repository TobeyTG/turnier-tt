import { getDivisions } from "@/backend/division";
import { Division, MatchDetails } from "@/types/db";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { getMatchesByDivisionIdNotDone } from "@/backend/match";
import { useDraggable } from "@dnd-kit/core";

export default function MatchList() {
  const [selectedDivision, setSelectedDivision] = useState<Division>();
  const divisionQuery = useQuery({
    queryKey: ["divisions"],
    queryFn: getDivisions,
  });

  const matchesQuery = useQuery({
    queryKey: ["matches-not-done", selectedDivision?.id],
    queryFn: () => getMatchesByDivisionIdNotDone(selectedDivision?.id),
  });

  const selectDivision = (value: string) => {
    const division = divisionQuery.data?.find((div) => String(div.id) === value);
    setSelectedDivision(division);
  };
  const sortedMatches = useMemo(() => {
    return (matchesQuery.data ?? []).toSorted((a, b) => (a.match?.round ?? 0) - (b.match?.round ?? 0));
  }, [matchesQuery.data]);

  return (
    <div className="flex w-1/3 flex-col">
      <div className="mb-4 flex flex-row items-center gap-4">
        <h2 className="font-bold">Spielklasse</h2>
        <Select
          items={{ null: "Alle", ...Object.fromEntries((divisionQuery.data ?? []).map((d) => [String(d.id), d.name])) }}
          value={String(selectedDivision?.id || "null")}
          onValueChange={selectDivision}
        >
          <SelectTrigger className="w-44 border-4 border-solid border-gray-200 p-4">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {divisionQuery.isLoading ? (
              <div>Loading...</div>
            ) : divisionQuery.data ? (
              <>
                <SelectItem key="alle" value="null">
                  Alle
                </SelectItem>
                {divisionQuery.data.map((division) => (
                  <SelectItem key={division.id} value={String(division.id)}>
                    {division.name}
                  </SelectItem>
                ))}
              </>
            ) : (
              <div>Keine Turniere</div>
            )}
          </SelectContent>
        </Select>
      </div>
      <div className="grid w-full grid-cols-9 overflow-x-scroll">
        <span className="font-bold">Spiel</span>
        <span className="font-bold">Gruppe</span>
        <span className="font-bold">TYP</span>
        <span className="col-span-2 font-bold">Spieler 1</span>
        <span className="col-span-2 font-bold">Spieler 2</span>
        <span className="font-bold">Tisch</span>
        <span className="font-bold">Runde</span>

        <div className="col-span-9 mb-2 border-b-4 border-blue-500"></div>
        <div className="col-span-9 flex flex-col">
          {sortedMatches.map((match: MatchDetails) => (
            <MatchEntry match={match} key={match.match.id} />
          ))}
        </div>
      </div>
    </div>
  );
}

function MatchEntry({ match }: { match: MatchDetails }) {
  const { attributes, listeners, setNodeRef } = useDraggable({
    id: "match-" + match.match.id,
  });

  if (match.player1 == null || match.player2 == null) {
    return;
  }

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      data-testid={`match-${match.match.id}`}
      className="grid w-full cursor-grab grid-cols-9 items-center"
    >
      <span className="truncate">{match.match.id}</span>
      <span className="truncate">{match.group ? match.group.name : "ko"}</span>
      <span className="truncate">{"Einzel"}</span>
      <span className="col-span-2 truncate">
        {match.player1.last_name}, {match.player1.first_name.charAt(0)}.
      </span>
      <span className="col-span-2 truncate">
        {match.player2.last_name}, {match.player2.first_name.charAt(0)}.
      </span>
      <span className="truncate">{match.match.table_name}</span>
      <span className="truncate">{match.match.round}</span>
      <div className="col-span-9 mb-2 border-b-2 border-gray-200"></div>
    </div>
  );
}
