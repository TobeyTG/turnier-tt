import { getDivisions } from "@/backend/division";
import { getGroupsByDivisionId } from "@/backend/group";
import { getMatchesByDivisionIdDone } from "@/backend/match";
import { getPlayersByDivisionId } from "@/backend/player";
import MatchDialog from "@/components/Matches/MatchDialog";
import ResultsList from "@/components/Results/ResultsList";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Division, Group, Match, MatchSet, Player } from "@/types/db";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

export const Route = createFileRoute("/results")({
  component: Results,
});

function Results() {
  const [selectedDivision, setSelectedDivision] = useState<Division>();
  const [selectedGroup, setSelectedGroup] = useState<Group>();
  const [selectedPlayer, setSelectedPlayer] = useState<Player>();
  const [selectedMatch, setSelectedMatch] = useState<[Match, Player, Player, Group, Division, MatchSet[]]>();
  const [open, setOpen] = useState(false);

  const divisionQuery = useQuery({
    queryKey: ["divisions"],
    queryFn: getDivisions,
  });

  const matchesQuery = useQuery({
    queryKey: ["matches-done", selectedDivision?.id],
    queryFn: () => getMatchesByDivisionIdDone(selectedDivision?.id),
  });

  const playersQuery = useQuery({
    queryKey: ["players", selectedDivision?.id],
    queryFn: () => (selectedDivision ? getPlayersByDivisionId(selectedDivision.id) : Promise.resolve([])),
    enabled: !!selectedDivision,
  });

  const groupsQuery = useQuery({
    queryKey: ["groups", selectedDivision?.id],
    queryFn: () => (selectedDivision ? getGroupsByDivisionId(selectedDivision.id) : Promise.resolve([])),
    enabled: !!selectedDivision,
  });

  const selectDivision = (value: string) => {
    const division = divisionQuery.data?.find((div) => String(div.id) === value) || undefined;
    setSelectedDivision(division);
    setSelectedGroup(undefined);
    setSelectedPlayer(undefined);
  };

  const selectGroup = (value: string) => {
    const group = groupsQuery.data?.find((group) => String(group.id) === value) || undefined;
    setSelectedGroup(group);
    setSelectedPlayer(undefined);
  };

  const selectPlayer = (value: string) => {
    const player = playersQuery.data?.find((player) => String(player.id) === value) || undefined;
    setSelectedPlayer(player);
  };

  const matches = matchesQuery.data || [];
  const filteredMatches = matches.filter((match) => {
    if (selectedGroup && match[3].id !== selectedGroup.id) return false;
    if (selectedPlayer && match[1].id !== selectedPlayer.id && match[2].id !== selectedPlayer.id) return false;
    return true;
  });

  return (
    <div className="flex min-h-[calc(100vh-102px)] min-w-screen flex-col bg-gray-50 p-6">
      <div className="flex gap-4">
        <Select
          items={{ null: "Alle", ...Object.fromEntries((divisionQuery.data ?? []).map((d) => [String(d.id), d.name])) }}
          value={selectedDivision ? String(selectedDivision.id) : "null"}
          onValueChange={selectDivision}
        >
          <SelectTrigger className="w-44 border-4 border-solid border-gray-200 p-4">
            <SelectValue placeholder="Select Division" />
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

        {selectedDivision && (
          <>
            <Select
              items={{
                null: "Alle",
                ...Object.fromEntries((groupsQuery.data ?? []).map((d) => [String(d.id), d.name])),
              }}
              value={selectedGroup ? String(selectedGroup.id) : "null"}
              onValueChange={selectGroup}
            >
              <SelectTrigger className="w-44 border-4 border-solid border-gray-200 p-4">
                <SelectValue placeholder="Select Group" />
              </SelectTrigger>
              <SelectContent>
                {groupsQuery.isLoading ? (
                  <div>Loading...</div>
                ) : groupsQuery.data ? (
                  <>
                    <SelectItem key="alle" value="null">
                      Alle
                    </SelectItem>
                    {groupsQuery.data.map((group: Group) => (
                      <SelectItem key={group.id} value={String(group.id)}>
                        {group.name}
                      </SelectItem>
                    ))}
                  </>
                ) : (
                  <div>Keine Gruppen</div>
                )}
              </SelectContent>
            </Select>

            <Select
              items={{
                null: "Alle",
                ...Object.fromEntries(
                  (playersQuery.data ?? []).map((p: Player) => [String(p.id), `${p.first_name} ${p.last_name}`]),
                ),
              }}
              value={selectedPlayer ? String(selectedPlayer.id) : "null"}
              onValueChange={selectPlayer}
            >
              <SelectTrigger className="w-44 border-4 border-solid border-gray-200 p-4">
                <SelectValue placeholder="Select Player" />
              </SelectTrigger>
              <SelectContent>
                {playersQuery.isLoading ? (
                  <div>Loading...</div>
                ) : playersQuery.data ? (
                  <>
                    <SelectItem key="alle" value="null">
                      Alle
                    </SelectItem>
                    {playersQuery.data.map((player: Player) => (
                      <SelectItem key={player.id} value={String(player.id)}>
                        {player.first_name} {player.last_name}
                      </SelectItem>
                    ))}
                  </>
                ) : (
                  <div>Keine Spieler</div>
                )}
              </SelectContent>
            </Select>
          </>
        )}
      </div>
      {matchesQuery.isLoading ? (
        <div>Loading matches...</div>
      ) : matches.length > 0 ? (
        <ResultsList matches={filteredMatches} setOpen={setOpen} setSelectedMatch={setSelectedMatch} />
      ) : (
        <div className="mt-4 p-2 font-bold">Keine Spieleinträge gefunden!</div>
      )}
      <MatchDialog open={open} setOpen={setOpen} match={selectedMatch} setSelectedMatch={setSelectedMatch} />
    </div>
  );
}
