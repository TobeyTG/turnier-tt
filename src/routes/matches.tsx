import { addMatchToTable, getAllMatchesNotDone } from "@/backend/match";
import MatchList from "@/components/Matches/MatchList";
import { Division, Group, Match, MatchSet, Player } from "@/types/db";
import { DndContext, DragEndEvent, DragOverlay, DragStartEvent } from "@dnd-kit/core";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { snapCenterToCursor } from "@dnd-kit/modifiers";
import Tables from "@/components/Matches/Tables";
import { fixCursorSnapOffset } from "@/utils/dnd";
import MatchDialog from "@/components/Matches/MatchDialog";
import { toast } from "sonner";
import { getTournament } from "@/backend/tournament";

export const Route = createFileRoute("/matches")({
  component: Matches,
});

function Matches() {
  const [activeMatch, setActiveMatch] = useState<[Match, Player, Player, Group, Division, MatchSet[]]>();
  const [matchDialogOpen, setMatchDialogOpen] = useState(false);
  const [dialogMatch, setDialogMatch] = useState<[Match, Player, Player, Group, Division, MatchSet[]]>();
  const queryTournament = useQuery({
    queryKey: ["tournament"],
    queryFn: getTournament,
  });

  const queryClient = useQueryClient();

  const handleDragEnd = async (event: DragEndEvent) => {
    const { over } = event;
    if (!over) return;
    const tableId = String(over.id).split("-")[1];
    const locked = String(over.id).split("-")[2];

    if (!activeMatch) return;
    if (locked === "locked") return toast.error("Tisch gesperrt");
    if (matches.some((match) => match[0].table_name === tableId)) return toast.error("Tisch bereits belegt");

    await addMatchToTable(activeMatch[0], Number(tableId), queryTournament.data, queryClient);
  };

  const matchesQuery = useQuery({
    queryKey: ["matches-not-done"],
    queryFn: getAllMatchesNotDone,
  });

  const matches = matchesQuery.data || [];

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    const draggedMatch = matches.find((match) => "match-" + match[0].id === active.id);
    setActiveMatch(draggedMatch);
  };

  return (
    <DndContext onDragEnd={handleDragEnd} onDragStart={handleDragStart} collisionDetection={fixCursorSnapOffset}>
      <div className="min-w-screen flex max-h-[calc(100vh-102px)] min-h-[calc(100vh-102px)] gap-8 p-6 first-letter:flex-row">
        <MatchList />
        <Tables
          matches={matches}
          setDialogOpen={setMatchDialogOpen}
          setDialogMatch={setDialogMatch}
          tournament={queryTournament.data}
        />
      </div>
      <DragOverlay modifiers={[snapCenterToCursor]}>
        {activeMatch ? (
          <div className="pointer-events-none flex max-w-fit justify-center rounded bg-gray-200 p-2 shadow-lg">
            <span>
              {activeMatch[1].last_name} vs {activeMatch[2].last_name}
            </span>
          </div>
        ) : null}
      </DragOverlay>
      <MatchDialog open={matchDialogOpen} setOpen={setMatchDialogOpen} match={dialogMatch} />
    </DndContext>
  );
}
