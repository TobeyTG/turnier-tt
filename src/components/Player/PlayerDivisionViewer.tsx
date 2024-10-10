import { Division, Player } from "@/types/db";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { useEffect, useState } from "react";
import { cn } from "@/utils/cn";
import { getPlayerDivisionByDivisionId } from "@/backend/player-division";
import { useQuery } from "@tanstack/react-query";

interface PlayerDivisionViewerProps {
  divisions: Division[];
  players: Player[];
  selectedPlayer: Player | null;
  setSelectedPlayer: (player: Player | null) => void;
}

export default function PlayerDivisionViewer({
  divisions,
  players,
  selectedPlayer,
  setSelectedPlayer,
}: PlayerDivisionViewerProps) {
  const [selectedDivision, setSelectedDivision] = useState<Division | null>(null);
  const [filteredPlayers, setFilteredPlayers] = useState<Player[]>([]);

  const playerDivisionQuery = useQuery({
    queryKey: ["player-division", selectedPlayer?.id],
    queryFn: () => (selectedDivision ? getPlayerDivisionByDivisionId(selectedDivision?.id) : Promise.resolve([])),
    enabled: !!players,
  });

  useEffect(() => {
    const filterPlayer = async () => {
      if (!selectedDivision || !playerDivisionQuery.data) {
        setFilteredPlayers(players);
        return;
      }
      const filteredPlayers = players.filter((player) =>
        playerDivisionQuery.data.some((tp) => tp.player_id === player.id),
      );
      setFilteredPlayers(filteredPlayers);
    };

    filterPlayer();
  }, [playerDivisionQuery.data, players, selectedDivision]);

  const selectDivision = async (value: string) => {
    const division = divisions.find((t) => String(t.id) === value);
    setSelectedDivision(division || null);
    if (!division) {
      setFilteredPlayers(players);
      return;
    }
    const division_player = await getPlayerDivisionByDivisionId(division.id);
    const filteredPlayers = players.filter((player) => division_player.some((tp) => tp.player_id === player.id));
    setFilteredPlayers(filteredPlayers);
  };

  const selectPlayer = (player: Player) => () => {
    if (selectedPlayer === player) {
      setSelectedPlayer(null);
      return;
    }
    setSelectedPlayer(player);
  };

  return (
    <div className="flex h-max flex-col gap-2 bg-white p-8 shadow-md">
      <Select defaultValue="null" value={String(selectedDivision?.id || "null")} onValueChange={selectDivision}>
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

      {filteredPlayers.map((player) => (
        <div
          key={player.id}
          className={cn(
            "flex flex-row gap-2 px-2 hover:cursor-pointer",
            selectedPlayer?.id === player.id ? "rounded-md bg-green-700 text-white" : "",
          )}
          onClick={selectPlayer(player)}
        >
          <span>{player.first_name}</span>
          <span>{player.last_name}</span>
          <span>{player.club}</span>
          <span>{player.birth_year}</span>
          <span>{player.ttr}</span>
          <span>{player.paid ? "Bezahlt" : "Nicht bezahlt"}</span>
        </div>
      ))}
    </div>
  );
}
