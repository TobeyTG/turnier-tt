import { useState } from "react";
import type { DragEndEvent, DragStartEvent } from "@dnd-kit/core";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { FileText, LayoutGrid, ListPlus, Megaphone } from "lucide-react";
import { z } from "zod";
import { commands } from "@/bindings";
import { DragArea } from "@/components/DragArea";
import { DragCard } from "@/components/DragCard";
import { PageHeader } from "@/components/layout/PageHeader";
import { OptionSelect } from "@/components/OptionSelect";
import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";
import { useAnnouncing } from "@/features/hall/hooks/useAnnounceCalls";
import { useCanAnnounce } from "@/features/hall/hooks/useCanAnnounce";
import { stopAnnouncements } from "@/features/hall/lib/announce";
import { busyPlayersOf, lastPlayedOf, planFill, queueOrder } from "@/features/hall/lib/fillTables";
import { ArrangeTables } from "@/features/hall/components/ArrangeTables";
import { layoutOf } from "@/features/hall/lib/layout";
import { firstNameInitials } from "@/features/hall/lib/namesakes";
import { MatchQueue } from "@/features/hall/components/MatchQueue";
import { MoveMatchDialog } from "@/features/hall/components/MoveMatchDialog";
import { printMatchSheet } from "@/features/print/lib/matchSheet";
import { TableCard } from "@/features/hall/components/TableCard";
import { TableGrid } from "@/features/hall/components/TableGrid";
import { useQueueActions } from "@/features/hall/hooks/useQueueActions";
import { ResultDialog } from "@/features/matches/components/ResultDialog";
import {
  divisionsQuery,
  finishedMatchesQuery,
  hallTablesQuery,
  openMatchesQuery,
  playersQuery,
  tournamentQuery,
} from "@/queries";
import { useForecast } from "@/features/schedule/hooks/useForecast";
import { dragUnderPointer } from "@/utils/dragUnderPointer";
import { playerName } from "@/utils/format";

export const Route = createFileRoute("/_app/hall")({
  staticData: { title: "Turnierhalle" },
  validateSearch: z.object({
    division: z.number().optional(),
    match: z.number().optional(),
    arrange: z.boolean().optional(),
  }),
  loader: ({ context: { queryClient } }) =>
    Promise.all([
      queryClient.query(finishedMatchesQuery),
      queryClient.query(hallTablesQuery),
      queryClient.query(playersQuery),
    ]),
  component: HallPage,
});

function HallPage() {
  const { division, match, arrange } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: tournament } = useSuspenseQuery(tournamentQuery);
  const { data: divisions } = useSuspenseQuery(divisionsQuery);
  const { data: openMatches } = useSuspenseQuery(openMatchesQuery);
  const { data: lastPlayed } = useSuspenseQuery({ ...finishedMatchesQuery, select: lastPlayedOf });
  const { data: hallTables } = useSuspenseQuery(hallTablesQuery);
  const { data: initials } = useSuspenseQuery({ ...playersQuery, select: firstNameInitials });
  const queryClient = useQueryClient();
  const lock = useMutation({
    mutationFn: async ({ number, locked }: { number: number; locked: boolean }) => {
      await commands.setTableLocked(number, locked);
      await queryClient.refetchQueries(hallTablesQuery);
    },
  });
  const locked = new Set(hallTables.flatMap((t) => (t.locked ? [t.number] : [])));
  // Counts at once, so that filling the tables right after it leaves this one out.
  if (lock.isPending) locked[lock.variables.locked ? "add" : "delete"](lock.variables.number);
  const [dragged, setDragged] = useState<number>();
  const [moving, setMoving] = useState<number>();

  const onTable = openMatches.filter((m) => m.match.table_name);
  // Taken off its table elsewhere: the dialog must not open again with the next call.
  if (moving !== undefined && !onTable.some((m) => m.match.id === moving)) setMoving(undefined);
  const busyPlayers = busyPlayersOf(onTable);
  const queue = openMatches
    .filter((m) => !m.match.table_name && m.player1 && m.player2)
    .filter((m) => division === undefined || m.match.division_id === division)
    .toSorted(queueOrder);
  const usable = tournament.table_number || 10;
  // A match at a table beyond the number must not vanish.
  const count = Math.max(usable, ...onTable.map((m) => Number(m.match.table_name) || 0));
  const tables = Array.from({ length: count }, (_, index) => index + 1);
  const layout = layoutOf(tables.length, hallTables);
  const draggedMatch = openMatches.find((m) => m.match.id === dragged);

  const canAnnounce = useCanAnnounce();
  const [announcing, setAnnouncing] = useAnnouncing();
  const callMatches = async (calls: { matchId: number; table: number }[]) => {
    for (const { matchId, table } of calls) await commands.assignTable(matchId, String(table));
    if (!tournament.print_on_shout || !tournament.printer) return;
    // Only after all the calls, so that a printer error does not leave tables empty.
    for (const { matchId } of calls) {
      const { match } = await commands.getMatch(matchId);
      if (!match.sheet_printed) await printMatchSheet(matchId, tournament.printer);
    }
  };
  const call = useMutation({
    mutationFn: (request: { matchId: number; table: number }) => callMatches([request]),
  });

  const freeTables = tables.filter(
    (number) => number <= usable && !locked.has(number) && !onTable.some((m) => m.match.table_name === String(number)),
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

  if (arrange)
    return (
      <ArrangeTables
        count={tables.length}
        layout={layout}
        onDone={() => navigate({ search: (s) => ({ ...s, arrange: undefined }) })}
      />
    );

  const cards = tables.map((number) => (
    <TableCard
      key={number}
      number={number}
      match={onTable.find((m) => m.match.table_name === String(number))}
      initials={initials}
      locked={locked.has(number)}
      onMove={
        freeTables.length > 0
          ? () => setMoving(onTable.find((m) => m.match.table_name === String(number))?.match.id)
          : undefined
      }
      onToggleLock={() => lock.mutate({ number, locked: !locked.has(number) })}
      onOpen={openResult}
    />
  ));

  return (
    <DragArea
      modifiers={[dragUnderPointer]}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => setDragged(undefined)}
    >
      <PageHeader title="Turnierhalle" description={`${onTable.length} von ${tables.length} Tischen belegt`}>
        {canAnnounce && (
          <Toggle
            variant="outline"
            aria-label="Aufrufe ansagen"
            title="Alle Aufrufe ansagen, auch die von anderen Rechnern (Sprachausgabe dieses Rechners)"
            pressed={!!announcing}
            onPressedChange={(on) => {
              setAnnouncing(on ? "on" : null);
              if (!on) stopAnnouncements();
            }}
          >
            <Megaphone />
            Ansagen
          </Toggle>
        )}
        <Button variant="outline" onClick={() => navigate({ search: (s) => ({ ...s, arrange: true }) })}>
          <LayoutGrid />
          Anordnen
        </Button>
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
          only={divisions.find((d) => d.id === division)?.name}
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
        <TableGrid cards={cards} layout={layout} />
      </div>
      <DragCard
        label={
          draggedMatch &&
          `${playerName(draggedMatch.player1, draggedMatch.partner1)} – ${playerName(draggedMatch.player2, draggedMatch.partner2)}`
        }
      />
      <MoveMatchDialog
        match={onTable.find((m) => m.match.id === moving)}
        freeTables={freeTables}
        onMove={(matchId, table) => call.mutate({ matchId, table })}
        onClose={() => setMoving(undefined)}
      />
      <ResultDialog matchId={match} onClose={() => navigate({ search: (s) => ({ ...s, match: undefined }) })} />
    </DragArea>
  );
}
