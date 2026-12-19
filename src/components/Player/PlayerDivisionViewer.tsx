import { Division, Player } from "@/types/db";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { useMemo, useState } from "react";
import { cn } from "@/utils/cn";
import { getPlayerDivisionByDivisionId, updatePlayerDivision } from "@/backend/player-division";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Checkbox } from "../ui/checkbox";

interface PlayerDivisionViewerProps {
  divisions: Division[];
  players: Player[];
  selectedPlayer: Player | null;
  setSelectedPlayer: (player: Player | null) => void;
  setSelectedDivisionParent: (division: Division | null) => void;
}

export default function PlayerDivisionViewer({
  divisions,
  players,
  selectedPlayer,
  setSelectedPlayer,
  setSelectedDivisionParent,
}: PlayerDivisionViewerProps) {
  const [selectedDivision, setSelectedDivision] = useState<Division | null>(null);
  const queryClient = useQueryClient();

  const playerDivisionQuery = useQuery({
    queryKey: ["player-division", selectedDivision?.id],
    queryFn: () => (selectedDivision ? getPlayerDivisionByDivisionId(selectedDivision?.id) : Promise.resolve([])),
    enabled: !!players && !!selectedDivision,
  });

  const filteredPlayers = useMemo(() => {
    if (!selectedDivision || !playerDivisionQuery.data) {
      return players;
    }
    return players.filter((player) => playerDivisionQuery.data.some((tp) => tp.player_id === player.id));
  }, [players, selectedDivision, playerDivisionQuery.data]);

  const setPresent = async (
    playerId: number,
    divisionId: number,
    isPresent: boolean | undefined,
    setPosition: number | undefined,
  ) => {
    await updatePlayerDivision(playerId, divisionId, isPresent, setPosition);
    queryClient.invalidateQueries({ queryKey: ["player-division", divisionId] });
  };

  const selectDivision = async (value: string) => {
    const division = divisions.find((t) => String(t.id) === value);
    setSelectedDivision(division || null);
    setSelectedDivisionParent(division || null);
    if (!division) {
      return;
    }
  };

  const selectPlayer = (player: Player) => (event: React.MouseEvent) => {
    if ((event.target as HTMLElement).closest(".checkbox")) {
      return;
    }

    if (selectedPlayer === player) {
      setSelectedPlayer(null);
      return;
    }
    setSelectedPlayer(player);
  };

  return (
    <div className="flex h-fit max-h-[calc(100vh-182px)] flex-col gap-2 bg-white p-8 shadow-md">
      <Select
        items={{ null: "Alle", ...Object.fromEntries((divisions ?? []).map((d) => [String(d.id), d.name])) }}
        defaultValue="null"
        value={String(selectedDivision?.id || "null")}
        onValueChange={selectDivision}
      >
        <SelectTrigger className="border-4 border-solid border-gray-200 p-4 font-semibold">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="null">Alle</SelectItem>
          {divisions.map((division) => (
            <SelectItem key={division.id} value={String(division.id)}>
              {division.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="overflow-y-scroll">
        <table className="min-w-full table-auto border-collapse rounded-md">
          <thead className="bg-gray-200">
            <tr>
              <th className="border p-2 text-left">Vorname</th>
              <th className="border p-2 text-left">Nachname</th>
              <th className="border p-2 text-left">Verein</th>
              <th className="border p-2 text-left">Geburtsjahr</th>
              <th className="border p-2 text-left">TTR</th>
              {selectedDivision && <th className="border p-2 text-left">Anwesend</th>}
              {selectedDivision && <th className="border p-2 text-left">Position</th>}
            </tr>
          </thead>

          <tbody>
            {filteredPlayers.map((player, index) => (
              <tr
                key={index}
                className={cn(
                  "cursor-pointer transition-colors hover:bg-gray-100",
                  selectedPlayer?.id === player.id
                    ? "bg-green-700 text-white transition-colors hover:bg-green-600"
                    : "",
                )}
                onClick={selectPlayer(player)}
              >
                <td className="p-2">{player.first_name}</td>
                <td className="p-2">{player.last_name}</td>
                <td className="p-2">{player.club}</td>
                <td className="p-2">{player.birth_year}</td>
                <td className="p-2">{player.ttr}</td>
                {selectedDivision && playerDivisionQuery.data && playerDivisionQuery.data.length > 0 && (
                  <td className="flex items-center justify-center p-2">
                    <Checkbox
                      className="checkbox"
                      checked={playerDivisionQuery.data?.find((tp) => tp.player_id === player.id)?.is_present || false}
                      onCheckedChange={async () => {
                        const playerDivision = playerDivisionQuery.data?.find((tp) => tp.player_id === player.id);
                        await setPresent(
                          player.id,
                          selectedDivision.id,
                          !playerDivision?.is_present,
                          playerDivision?.set_position,
                        );
                      }}
                    />
                  </td>
                )}
                {selectedDivision && playerDivisionQuery.data && playerDivisionQuery.data.length > 0 && (
                  <td className="border p-2 text-center">
                    <span>{playerDivisionQuery.data?.find((tp) => tp.player_id === player.id)?.set_position}</span>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
