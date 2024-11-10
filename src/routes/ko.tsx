import { getDivisions } from "@/backend/division";
import { getGroupsByDivisionId } from "@/backend/group";
import LoadingIndicator from "@/components/LoadingIndicator";
import { Division } from "@/types/db";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { drawToKo, generateKoTree } from "@/utils/ko";
import KoTree from "@/components/KO/KoTree";
import { deleteKoMatchesByDivisionId, removeAllPlayersFromKoByDivisionID } from "@/backend/match";
import KoPlayerListComponent from "@/components/KO/KoPlayerList";
import { getPlayersQualifiedForKo } from "@/utils/matchUtils";
import { toast } from "sonner";
import { useDivisionStore } from "@/hooks/useDivisionStore";

export const Route = createFileRoute("/ko")({
  component: Ko,
});

function Ko() {
  const division = useDivisionStore((state) => state.division);
  const [selectedDivision, setSelectedDivision] = useState<Division | undefined>(division);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const divisionQuery = useQuery({
    queryKey: ["divisions"],
    queryFn: getDivisions,
  });

  useEffect(() => {
    if (divisionQuery.data && divisionQuery.data.length > 0 && !selectedDivision) {
      const firstDivision = divisionQuery.data[0];
      setSelectedDivision(firstDivision);
    }
  }, [divisionQuery.data, selectedDivision]);

  const playersQuery = useQuery({
    queryKey: ["players-list-ko", selectedDivision?.id],
    queryFn: () => getPlayersQualifiedForKo(selectedDivision?.id || 0),
    enabled: !!selectedDivision,
  });

  const groupsQuery = useQuery({
    queryKey: ["groups", selectedDivision?.id],
    queryFn: () => (selectedDivision ? getGroupsByDivisionId(selectedDivision.id) : Promise.resolve([])),
    enabled: !!selectedDivision,
  });

  const groups = groupsQuery.data || [];
  const players = playersQuery.data || [];

  const selectDivision = async (value: string) => {
    if (divisionQuery.data === undefined) {
      return;
    }
    const division = divisionQuery.data.find((t) => String(t.id) === value);
    setSelectedDivision(division || undefined);
    useDivisionStore.setState({ division: division });
    if (!division) {
      return;
    }
  };

  const drawKO = async () => {
    if (!selectedDivision || !playersQuery.data || !groups) {
      return;
    }

    if (selectedDivision && selectedDivision.phase !== "ko") {
      return toast.error("Die Gruppenphase ist noch nicht abgeschlossen");
    }

    await drawToKo(players, selectedDivision.id);
    queryClient.invalidateQueries({ queryKey: ["ko-matches", selectedDivision.id] });
    queryClient.invalidateQueries({ queryKey: ["players-list-ko", selectedDivision.id] });
  };

  const removePlayerKO = async () => {
    if (!selectedDivision) {
      return;
    }
    if (selectedDivision && selectedDivision.phase !== "ko") {
      return toast.error("Die Gruppenphase ist noch nicht abgeschlossen");
    }

    await removeAllPlayersFromKoByDivisionID(selectedDivision.id);
    queryClient.invalidateQueries({ queryKey: ["ko-matches", selectedDivision.id] });
    queryClient.invalidateQueries({ queryKey: ["players-list-ko", selectedDivision.id] });
  };

  const doGenerateKoTree = async () => {
    if (selectedDivision && selectedDivision.phase !== "ko") {
      return toast.error("Die Gruppenphase ist noch nicht abgeschlossen");
    }
    await generateKoTree(selectedDivision!.qualifying_places! * groups.length, selectedDivision?.id || 0);
    await queryClient.invalidateQueries({ queryKey: ["ko-matches", selectedDivision?.id] });
    await queryClient.invalidateQueries({ queryKey: ["players-list-ko", selectedDivision?.id] });
  };

  const deleteKoTree = async () => {
    if (selectedDivision && selectedDivision.phase !== "ko") {
      return toast.error("Die Gruppenphase ist noch nicht abgeschlossen");
    }

    await deleteKoMatchesByDivisionId(selectedDivision?.id || 0);
    await queryClient.invalidateQueries({ queryKey: ["ko-matches", selectedDivision?.id] });
    await queryClient.invalidateQueries({ queryKey: ["players-list-ko", selectedDivision?.id] });
  };

  console.log("selectedDivision", selectedDivision);

  return (
    <div className="min-w-screen flex min-h-[calc(100vh-102px)] justify-between bg-gray-50">
      <div className="flex w-full flex-col gap-2 p-4">
        <div className="flex items-center gap-2">
          <span>Spielklasse</span>
          <Select value={String(selectedDivision?.id || "null")} onValueChange={selectDivision}>
            <SelectTrigger className="w-44 border-4 border-solid border-gray-200 p-4">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {divisionQuery.isLoading ? (
                <div>Loading...</div>
              ) : divisionQuery.data ? (
                divisionQuery.data.map((division) => (
                  <SelectItem key={division.id} value={String(division.id)}>
                    {division.name}
                  </SelectItem>
                ))
              ) : (
                <div>Keine Turniere</div>
              )}
            </SelectContent>
          </Select>
        </div>
        <div className="mb-5 mt-2 flex gap-2">
          <Button
            className="w-max rounded border-2 border-solid border-green-600 bg-white px-4 py-2 text-center font-semibold text-green-600 transition-colors duration-200 hover:bg-white hover:text-green-700"
            onClick={() => {
              navigate({ to: "/groups" });
            }}
          >
            Vorrunde Gruppe
          </Button>
          <Button
            className="w-max rounded bg-green-600 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-green-700"
            onClick={() => {
              navigate({ to: "/ko" });
            }}
          >
            Endrunde KO
          </Button>
        </div>
        <div className="flex gap-2">
          <Button
            className="w-max rounded bg-green-600 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-green-700"
            onClick={doGenerateKoTree}
          >
            KO-Baum generieren
          </Button>
          <Button
            className="w-max rounded bg-green-600 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-green-700"
            onClick={deleteKoTree}
          >
            KO-Baum löschen
          </Button>
        </div>
        {selectedDivision && selectedDivision.phase == "ko" ? (
          <KoTree selectedDivision={selectedDivision} />
        ) : (
          <div className="mt-4 text-xl font-bold italic"> Gruppenphase noch nicht abgeschlossen</div>
        )}
      </div>

      <div className="flex flex-col gap-2 p-4">
        <div className="flex gap-2">
          <Button
            className="w-64 rounded bg-green-600 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-green-700"
            onClick={removePlayerKO}
          >
            Löschen
          </Button>
          <Button
            className="w-64 rounded bg-green-600 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-green-700"
            onClick={drawKO}
          >
            Auslosen
          </Button>
        </div>
        {selectedDivision?.id ? <KoPlayerListComponent players={players} /> : <LoadingIndicator />}
      </div>
    </div>
  );
}
