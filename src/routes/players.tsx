import { useState } from "react";
import { Player } from "@/types/db";
import PlayerForm from "@/components/Player/PlayerForm";
import { createFileRoute } from "@tanstack/react-router";
import { getPlayers } from "@/backend/player";
import { getDivisions } from "@/backend/division";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { open } from "@tauri-apps/plugin-dialog";
import { importPlayersCSV } from "@/utils/csv";
import PlayerDivisionViewer from "@/components/Player/PlayerDivisionViewer";

export const Route = createFileRoute("/players")({
  component: Players,
});

function Players() {
  const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null);
  const [divisionValues, setDivisionValues] = useState<Record<string, boolean>>({});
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

  return (
    <div className="min-w-screen flex min-h-[calc(100vh-102px)] flex-row gap-20 bg-gray-50 p-10">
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
      />
      <button
        className="h-min rounded bg-green-600 p-4 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-green-700"
        onClick={importPlayers}
      >
        Spieler importieren
      </button>
    </div>
  );
}
