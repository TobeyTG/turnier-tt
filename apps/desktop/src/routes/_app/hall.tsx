import { useState } from "react";
import {
  DndContext,
  type DragEndEvent,
  DragOverlay,
  type DragStartEvent,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { commands } from "@/bindings";
import { PageHeader } from "@/components/layout/PageHeader";
import { OptionSelect } from "@/components/OptionSelect";
import { MatchQueue } from "@/features/hall/MatchQueue";
import { printMatchSheet } from "@/features/hall/print";
import { TableCard } from "@/features/hall/TableCard";
import { ResultDialog } from "@/features/matches/ResultDialog";
import { divisionsQuery, openMatchesQuery, tournamentQuery } from "@/queries";
import { playerName } from "@/utils/format";

export const Route = createFileRoute("/_app/hall")({
  staticData: { title: "Turnierhalle" },
  validateSearch: z.object({ division: z.number().optional(), match: z.number().optional() }),
  component: HallPage,
});

function HallPage() {
  const { division, match } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: tournament } = useSuspenseQuery(tournamentQuery);
  const { data: divisions } = useSuspenseQuery(divisionsQuery);
  const { data: openMatches } = useSuspenseQuery(openMatchesQuery);
  const [locked, setLocked] = useState<ReadonlySet<number>>(new Set());
  const [dragged, setDragged] = useState<number>();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const onTable = openMatches.filter((m) => m.match.table_name);
  const busyPlayers = new Set(onTable.flatMap((m) => [m.match.player1, m.match.player2]).filter((id) => id !== null));
  const queue = openMatches
    .filter((m) => !m.match.table_name && m.player1 && m.player2)
    .filter((m) => division === undefined || m.match.division_id === division)
    .toSorted((a, b) => (a.match.round ?? 0) - (b.match.round ?? 0) || a.match.id - b.match.id);
  const tables = Array.from({ length: tournament.table_number || 10 }, (_, index) => index + 1);
  const draggedMatch = openMatches.find((m) => m.match.id === dragged);

  const call = useMutation({
    mutationFn: async ({ matchId, table }: { matchId: number; table: number }) => {
      await commands.assignTable(matchId, String(table));
      if (tournament.print_on_shout && tournament.printer) await printMatchSheet(matchId, tournament.printer);
    },
  });

  const onDragStart = ({ active }: DragStartEvent) => setDragged(Number(String(active.id).replace("match-", "")));
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setDragged(undefined);
    if (!over) return;
    call.mutate({
      matchId: Number(String(active.id).replace("match-", "")),
      table: Number(String(over.id).replace("table-", "")),
    });
  };
  const divisionOptions = { all: "Alle Klassen", ...Object.fromEntries(divisions.map((d) => [String(d.id), d.name])) };

  return (
    <DndContext sensors={sensors} collisionDetection={pointerWithin} onDragStart={onDragStart} onDragEnd={onDragEnd}>
      <PageHeader title="Turnierhalle" description={`${onTable.length} von ${tables.length} Tischen belegt`} />
      <div className="flex min-h-0 flex-1 gap-6">
        <MatchQueue
          matches={queue}
          busyPlayers={busyPlayers}
          toolbar={
            <OptionSelect
              options={divisionOptions}
              value={division === undefined ? "all" : String(division)}
              onValueChange={(value) =>
                navigate({
                  search: (s) => ({ ...s, division: value === "all" ? undefined : Number(value) }),
                  replace: true,
                })
              }
              className="mt-2 w-full"
              aria-label="Spielklasse"
            />
          }
        />
        <div className="grid flex-1 auto-rows-min grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-6">
          {tables.map((number) => (
            <TableCard
              key={number}
              number={number}
              match={onTable.find((m) => m.match.table_name === String(number))}
              locked={locked.has(number)}
              printer={tournament.printer ?? ""}
              onToggleLock={() =>
                setLocked((current) => {
                  const next = new Set(current);
                  if (!next.delete(number)) next.add(number);
                  return next;
                })
              }
              onOpen={(id) => navigate({ search: (s) => ({ ...s, match: id }) })}
            />
          ))}
        </div>
      </div>
      <DragOverlay>
        {draggedMatch && (
          <div className="rounded-lg border bg-popover px-3 py-2 text-sm font-medium shadow-lg">
            {playerName(draggedMatch.player1, draggedMatch.partner1)} –{" "}
            {playerName(draggedMatch.player2, draggedMatch.partner2)}
          </div>
        )}
      </DragOverlay>
      <ResultDialog matchId={match} onClose={() => navigate({ search: (s) => ({ ...s, match: undefined }) })} />
    </DndContext>
  );
}
