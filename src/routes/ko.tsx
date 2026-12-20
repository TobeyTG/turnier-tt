import { getDivisions } from "@/backend/division";
import { commands, KoDrawMode } from "@/bindings";
import LoadingIndicator from "@/components/LoadingIndicator";
import { Division } from "@/types/db";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import KoTree from "@/components/KO/KoTree";
import KoPlayerListComponent from "@/components/KO/KoPlayerList";
import { useDivisionStore } from "@/hooks/useDivisionStore";

export const Route = createFileRoute("/ko")({
  component: Ko,
});

function Ko() {
  const division = useDivisionStore((state) => state.division);
  const [chosenDivision, setSelectedDivision] = useState<Division | undefined>(division);
  const navigate = useNavigate();

  const divisionQuery = useQuery({
    queryKey: ["divisions"],
    queryFn: getDivisions,
  });

  const selectedDivision = chosenDivision ?? divisionQuery.data?.[0];

  const entrantsQuery = useQuery({
    queryKey: ["ko-entrants", selectedDivision?.id],
    queryFn: () => commands.getKoEntrants(selectedDivision!.id),
    enabled: !!selectedDivision,
  });

  const selectDivision = async (value: string) => {
    const division = divisionQuery.data?.find((t) => String(t.id) === value);
    setSelectedDivision(division);
    useDivisionStore.setState({ division });
  };

  const drawKo = async (mode: KoDrawMode) => {
    if (!selectedDivision) return;
    await commands.drawKo(selectedDivision.id, mode);
  };

  const deleteKo = async () => {
    if (!selectedDivision) return;
    await commands.deleteKo(selectedDivision.id);
  };

  return (
    <div className="flex min-h-[calc(100vh-102px)] min-w-screen justify-between bg-gray-50">
      <div className="flex w-full flex-col gap-2 p-4">
        <div className="flex items-center gap-2">
          <span>Spielklasse</span>
          <Select
            items={Object.fromEntries((divisionQuery.data ?? []).map((d) => [String(d.id), d.name]))}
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
        <div className="mt-2 mb-5 flex gap-2">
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
            onClick={() => drawKo("seeded")}
          >
            KO auslosen (gesetzt)
          </Button>
          <Button
            className="w-max rounded bg-green-600 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-green-700"
            onClick={() => drawKo("random")}
          >
            KO auslosen (zufällig)
          </Button>
          <Button
            className="w-max rounded bg-green-600 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-green-700"
            onClick={deleteKo}
          >
            KO-Baum löschen
          </Button>
        </div>
        <KoTree selectedDivision={selectedDivision} />
      </div>

      <div className="flex flex-col gap-2 p-4">
        {selectedDivision?.id ? <KoPlayerListComponent entrants={entrantsQuery.data ?? []} /> : <LoadingIndicator />}
      </div>
    </div>
  );
}
