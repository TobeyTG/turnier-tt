import { createGroups, deleteGroups, getGroupsByDivisionId, removeAllPlayersFromDivisionGroups } from "@/backend/group";
import { getPlayers, getPlayersByDivisionId } from "@/backend/player";
import { getDivisions, setQualifyingPlacesAndPhaseForDivision } from "@/backend/division";
import GroupComponent from "@/components/Group/Group";
import LoadingIndicator from "@/components/LoadingIndicator";
import PlayerListComponent from "@/components/Player/PlayerList";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Division } from "@/types/db";
import { calculateGroupSizes, generateShuffledGroups } from "@/utils/tournament";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { DndContext, DragEndEvent } from "@dnd-kit/core";
import { createGroupPlayerWithMatches } from "@/backend/group-player";
import { useDivisionStore } from "@/hooks/useDivisionStore";
import { getPlayerDivisionByDivisionId } from "@/backend/player-division";

export const Route = createFileRoute("/groups")({
  component: Groups,
});

function Groups() {
  const division = useDivisionStore((state) => state.division);
  const [chosenDivision, setSelectedDivision] = useState<Division | undefined>(division);
  const [groupsCount, setGroupsCount] = useState<number>(2);
  const [qualifyingPlaces, setQualifyingPlaces] = useState<number>(2);
  const [system, setSystem] = useState<string>("gruppe-ko");
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const divisionQuery = useQuery({
    queryKey: ["divisions"],
    queryFn: getDivisions,
  });

  const selectedDivision = chosenDivision ?? divisionQuery.data?.[0];

  const playersQuery = useQuery({
    queryKey: ["players-list", selectedDivision?.id],
    queryFn: () => (selectedDivision ? getPlayersByDivisionId(selectedDivision.id) : getPlayers()),
    enabled: !!selectedDivision,
  });

  const playerDivisionQuery = useQuery({
    queryKey: ["player-division", selectedDivision?.id],
    queryFn: () => (selectedDivision ? getPlayerDivisionByDivisionId(selectedDivision?.id) : Promise.resolve([])),
    enabled: !!playersQuery.data && !!selectedDivision,
  });

  const playerDivisions = playerDivisionQuery.data || [];

  const createDivisionGroups = async () => {
    if (!selectedDivision) {
      return;
    }
    await Promise.all([
      createGroups(selectedDivision.id, groupsCount),
      setQualifyingPlacesAndPhaseForDivision(selectedDivision.id, qualifyingPlaces, "group"),
    ]);

    queryClient.invalidateQueries({ queryKey: ["groups", selectedDivision.id] });
    queryClient.invalidateQueries({ queryKey: ["divisions", selectedDivision?.id] });
  };

  const deleteDivisionGroups = async () => {
    if (!selectedDivision) {
      return;
    }
    await Promise.all([removeAllPlayersFromDivisionGroups(selectedDivision.id), deleteGroups(selectedDivision.id)]);
    queryClient.invalidateQueries({ queryKey: ["groups", selectedDivision.id] });
    queryClient.invalidateQueries({ queryKey: ["players-list", selectedDivision?.id] });
    queryClient.invalidateQueries({ queryKey: ["players-list-no-group", selectedDivision.id] });
    for (const group of groups) {
      queryClient.invalidateQueries({ queryKey: ["group-component", group.id] });
      queryClient.invalidateQueries({ queryKey: ["players-in-group", group.id] });
    }
  };

  const groupsQuery = useQuery({
    queryKey: ["groups", selectedDivision?.id],
    queryFn: () => (selectedDivision ? getGroupsByDivisionId(selectedDivision.id) : Promise.resolve([])),
    enabled: !!selectedDivision,
  });

  const groups = groupsQuery.data || [];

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

  const drawGroups = async () => {
    if (!selectedDivision || !playersQuery.data || !groups) {
      return;
    }
    await generateShuffledGroups(playersQuery.data, groups, playerDivisions);
    queryClient.invalidateQueries({ queryKey: ["players-list", selectedDivision?.id] });
    queryClient.invalidateQueries({ queryKey: ["players-list-no-group", selectedDivision.id] });
    for (const group of groups) {
      queryClient.invalidateQueries({ queryKey: ["group-component", group.id] });
      queryClient.invalidateQueries({ queryKey: ["players-in-group", group.id] });
    }
  };

  const removePlayerFromGroups = async () => {
    if (!selectedDivision) {
      return;
    }
    await removeAllPlayersFromDivisionGroups(selectedDivision?.id);
    queryClient.invalidateQueries({ queryKey: ["players-list", selectedDivision?.id] });
    queryClient.invalidateQueries({ queryKey: ["players-list-no-group", selectedDivision.id] });
    for (const group of groups) {
      queryClient.invalidateQueries({ queryKey: ["group-component", group.id] });
      queryClient.invalidateQueries({ queryKey: ["players-in-group", group.id] });
    }
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!active || !over) {
      return;
    }
    const playerId = String(active.id).split("-")[1];
    const groupId = String(over.id).split("-")[1];
    await createGroupPlayerWithMatches({ group_id: Number(groupId), player_id: Number(playerId) });
    queryClient.invalidateQueries({ queryKey: ["players-list", selectedDivision?.id] });
    queryClient.invalidateQueries({ queryKey: ["players-list-no-group", selectedDivision?.id] });
    for (const group of groups) {
      queryClient.invalidateQueries({ queryKey: ["group-component", group.id] });
      queryClient.invalidateQueries({ queryKey: ["players-in-group", group.id] });
    }
  };

  return (
    <DndContext onDragEnd={handleDragEnd}>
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
            <span className="ml-3">Anzahl Teilnehmer</span>
            {playersQuery.isLoading ? (
              <LoadingIndicator />
            ) : (
              <span className="font-semibold text-green-600">{playersQuery.data?.length}</span>
            )}
          </div>
          <div className="mt-2 mb-5 flex gap-2">
            <Button className="w-max rounded bg-green-600 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-green-700">
              Vorrunde Gruppe
            </Button>
            <Button
              className="w-max rounded border-2 border-solid border-green-600 bg-white px-4 py-2 text-center font-semibold text-green-600 transition-colors duration-200 hover:bg-white hover:text-green-700"
              onClick={() => {
                navigate({ to: "/ko" });
              }}
            >
              Endrunde KO
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <span>Annzahl der Gruppen</span>
            {calculateGroupSizes(playersQuery.data?.length || 0, groupsCount)}
            <input
              type="number"
              className="w-20 border-2 border-solid border-gray-200 p-2"
              value={groupsCount}
              onChange={(e) => setGroupsCount(Number(e.target.value))}
            />
            <div className="flex items-center gap-2">
              <span>Quali Plätze</span>
              <input
                type="number"
                className="w-20 border-2 border-solid border-gray-200 p-2"
                value={qualifyingPlaces}
                onChange={(e) => setQualifyingPlaces(Number(e.target.value))}
              />
            </div>
            <Select
              items={{ "gruppe-ko": "VR Gruppe, ER KO System", "gruppe-gruppe": "VR Gruppe, ER Gruppe" }}
              value={system}
              onValueChange={setSystem}
            >
              <SelectTrigger className="w-max border-4 border-solid border-gray-200 p-4">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="gruppe-ko">VR Gruppe, ER KO System</SelectItem>
                <SelectItem value="gruppe-gruppe">VR Gruppe, ER Gruppe</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex gap-2">
            <Button
              className="w-max rounded bg-green-600 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-green-700"
              onClick={() => createDivisionGroups()}
            >
              Gruppen erstellen
            </Button>
            <Button
              className="w-max rounded bg-green-600 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-green-700"
              onClick={() => deleteDivisionGroups()}
            >
              Gruppen löschen
            </Button>
          </div>
          <div className="mt-4 flex flex-row flex-wrap gap-20">
            {groups.map((group) => (
              <GroupComponent key={group.id} groupID={group.id} />
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-2 p-4">
          <div className="flex gap-2">
            <Button
              className="w-64 rounded bg-green-600 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-green-700"
              onClick={removePlayerFromGroups}
            >
              Löschen
            </Button>
            <Button
              className="w-64 rounded bg-green-600 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-green-700"
              onClick={drawGroups}
            >
              Auslosen
            </Button>
          </div>
          {selectedDivision?.id ? <PlayerListComponent divisionId={selectedDivision?.id} /> : <LoadingIndicator />}
        </div>
      </div>
    </DndContext>
  );
}
