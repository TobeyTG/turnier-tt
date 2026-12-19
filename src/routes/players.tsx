import { useState } from "react";
import { Division, Player } from "@/types/db";
import PlayerForm from "@/components/Player/PlayerForm";
import { createFileRoute } from "@tanstack/react-router";
import { getPlayers } from "@/backend/player";
import { getDivisions } from "@/backend/division";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { open } from "@tauri-apps/plugin-dialog";
import { importPlayersCSV } from "@/utils/csv";
import PlayerDivisionViewer from "@/components/Player/PlayerDivisionViewer";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { setBestPlayers } from "@/backend/player-division";

export const Route = createFileRoute("/players")({
  component: Players,
});

function Players() {
  const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null);
  const [selectedDivision, setSelectedDivision] = useState<Division | null>(null);
  const [divisionValues, setDivisionValues] = useState<Record<string, boolean>>({});
  const [setPlayersCount, setSetPlayersCount] = useState<string>("1");
  const queryClient = useQueryClient();

  const playersQuery = useQuery({
    queryKey: ["players-list"],
    queryFn: getPlayers,
  });

  const divisionQuery = useQuery({
    queryKey: ["divisions"],
    queryFn: getDivisions,
  });

  const resetSelectedPlayer = () => {
    setSelectedPlayer(null);
    setDivisionValues({});
  };

  const importPlayers = async () => {
    const selected = await open({
      filters: [
        {
          name: "CSV",
          extensions: ["csv"],
        },
      ],
    });
    await importPlayersCSV(selected);
    queryClient.invalidateQueries({ queryKey: ["players-list"] });
  };

  const setPlayers = async (count: string) => {
    if (!selectedDivision || !playersQuery.data) return;
    const playerCount = count === "all" ? -1 : Number(count);
    await setBestPlayers(selectedDivision.id, playerCount);
    queryClient.invalidateQueries({ queryKey: ["player-division", selectedDivision.id] });
  };

  return (
    <div className="flex max-h-[calc(100vh-102px)] min-h-[calc(100vh-102px)] min-w-screen flex-row gap-20 bg-gray-50 p-10">
      <PlayerForm
        selectedPlayer={selectedPlayer}
        resetSelectedPlayer={resetSelectedPlayer}
        divisionValues={divisionValues}
        setDivisionValues={setDivisionValues}
        divisions={divisionQuery.data || []}
      />
      <PlayerDivisionViewer
        players={playersQuery.data || []}
        divisions={divisionQuery.data || []}
        selectedPlayer={selectedPlayer}
        setSelectedPlayer={(player) => setSelectedPlayer(player)}
        setSelectedDivisionParent={setSelectedDivision}
      />
      <div className="flex flex-col gap-4">
        <button
          className="h-min rounded bg-green-600 p-4 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-green-700"
          onClick={importPlayers}
        >
          Spieler importieren
        </button>
        {selectedDivision && (
          <div className="flex flex-row gap-2">
            <Select
              items={{ all: "Alle" }}
              defaultValue="all"
              value={setPlayersCount}
              onValueChange={setSetPlayersCount}
            >
              <SelectTrigger className="max-h-full rounded-md border-4 border-solid border-gray-200 p-2 font-semibold">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Alle</SelectItem>

                {Array.from({ length: 10 }, (_, i) => (
                  <SelectItem key={i + 1} value={String(i + 1)}>
                    {i + 1}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <button
              className="h-min rounded-md bg-green-600 p-4 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-green-700"
              onClick={() => setPlayers(setPlayersCount)}
            >
              Spieler setzen
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
