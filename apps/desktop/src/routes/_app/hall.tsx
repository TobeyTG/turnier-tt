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
import { FileText, ListPlus, Megaphone } from "lucide-react";
import { z } from "zod";
import { commands } from "@/bindings";
import { PageHeader } from "@/components/layout/PageHeader";
import { OptionSelect } from "@/components/OptionSelect";
import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";
import { announce, canAnnounce } from "@/features/hall/lib/announce";
import { useStored } from "@/hooks/useStored";
import { busyPlayersOf, lastPlayedOf, planFill, queueOrder } from "@/features/hall/lib/fillTables";
import { MatchQueue } from "@/features/hall/components/MatchQueue";
import { printMatchSheet } from "@/features/print/lib/matchSheet";
import { TableCard } from "@/features/hall/components/TableCard";
import { useQueueActions } from "@/features/hall/hooks/useQueueActions";
import { ResultDialog } from "@/features/matches/components/ResultDialog";
import { divisionsQuery, finishedMatchesQuery, openMatchesQuery, tournamentQuery } from "@/queries";
import { useForecast } from "@/features/schedule/hooks/useForecast";
import { playerName } from "@/utils/format";

export const Route = createFileRoute("/_app/hall")({
  staticData: { title: "Turnierhalle" },
  validateSearch: z.object({ division: z.number().optional(), match: z.number().optional() }),
  loader: ({ context: { queryClient } }) => queryClient.query(finishedMatchesQuery),
  component: HallPage,
});

function HallPage() {
  const { division, match } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: tournament } = useSuspenseQuery(tournamentQuery);
  const { data: divisions } = useSuspenseQuery(divisionsQuery);
  const { data: openMatches } = useSuspenseQuery(openMatchesQuery);
  const { data: lastPlayed } = useSuspenseQuery({ ...finishedMatchesQuery, select: lastPlayedOf });
  const [locked, setLocked] = useState<ReadonlySet<number>>(new Set());
  const [dragged, setDragged] = useState<number>();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const onTable = openMatches.filter((m) => m.match.table_name);
  const busyPlayers = busyPlayersOf(onTable);
  const queue = openMatches
    .filter((m) => !m.match.table_name && m.player1 && m.player2)
    .filter((m) => division === undefined || m.match.division_id === division)
    .toSorted(queueOrder);
  const tables = Array.from({ length: tournament.table_number || 10 }, (_, index) => index + 1);
  const draggedMatch = openMatches.find((m) => m.match.id === dragged);

  const [announcing, setAnnouncing] = useStored("announce-calls");
  const called = (matchId: number, table: number) => {
    const m = openMatches.find((o) => o.match.id === matchId);
    if (announcing && m) announce(m, String(table));
  };
  const callMatches = async (calls: { matchId: number; table: number }[]) => {
    for (const { matchId, table } of calls) {
      await commands.assignTable(matchId, String(table));
      called(matchId, table);
    }
    if (!tournament.print_on_shout || !tournament.printer) return;
    // Only after all the calls, so that a printer error does not leave tables empty.
    for (const { matchId } of calls) {
      const printed = openMatches.find((m) => m.match.id === matchId)?.match.sheet_printed;
      if (!printed) await printMatchSheet(matchId, tournament.printer);
    }
  };
  const call = useMutation({
    mutationFn: (request: { matchId: number; table: number }) => callMatches([request]),
  });

  const freeTables = tables.filter(
    (number) => !locked.has(number) && !onTable.some((m) => m.match.table_name === String(number)),
  );
  const openResult = (id: number) => void navigate({ search: (s) => ({ ...s, match: id }) });
  const queueActions = useQueueActions({
    nextTable: freeTables[0],
    busyPlayers,
    calling: call.isPending,
    onCall: call.mutate,
    onOpenResult: openResult,
  });
  const plan = planFill(queue, freeTables, busyPlayers);
  const schedule = useForecast();
  const fill = useMutation({
    mutationFn: () => callMatches(plan),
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
      <PageHeader title="Turnierhalle" description={`${onTable.length} von ${tables.length} Tischen belegt`}>
        {canAnnounce && (
          <Toggle
            variant="outline"
            aria-label="Aufrufe ansagen"
            title="Aufrufe ansagen (Sprachausgabe dieses Rechners)"
            pressed={!!announcing}
            onPressedChange={(on) => setAnnouncing(on ? "on" : null)}
          >
            <Megaphone />
            Ansagen
          </Toggle>
        )}
        <Button
          variant="outline"
          onClick={() => commands.createWindow("/sheets?blank=8", "sheets-blank", "Leere Schiedsrichterzettel")}
        >
          <FileText />
          Leere Zettel
        </Button>
        <Button disabled={plan.length === 0 || fill.isPending} onClick={() => fill.mutate()}>
          <ListPlus />
          Freie Tische füllen
        </Button>
      </PageHeader>
      <div className="flex min-h-0 flex-1 gap-6">
        <MatchQueue
          matches={queue}
          actionsOf={queueActions}
          busyPlayers={busyPlayers}
          lastPlayed={lastPlayed}
          planned={schedule.matches}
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
        <div className="grid flex-1 auto-rows-min grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-6">
          {tables.map((number) => (
            <TableCard
              key={number}
              number={number}
              match={onTable.find((m) => m.match.table_name === String(number))}
              locked={locked.has(number)}
              onToggleLock={() =>
                setLocked((current) => {
                  const next = new Set(current);
                  if (!next.delete(number)) next.add(number);
                  return next;
                })
              }
              onOpen={openResult}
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
