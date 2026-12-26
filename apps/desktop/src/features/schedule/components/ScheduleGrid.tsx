import { DragOverlay, useDraggable, useDroppable, type DragEndEvent, type DragStartEvent } from "@dnd-kit/core";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Plus, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { commands, type PlanSlot_Deserialize } from "@/bindings";
import { ContextActions, MoreActions } from "@/components/ActionMenu";
import { ConfirmButton } from "@/components/ConfirmButton";
import { DragArea } from "@/components/DragArea";
import { OptionSelect } from "@/components/OptionSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { queueOrder } from "@/features/hall/lib/fillTables";
import { stageLabel } from "@/features/matches/lib/status";
import {
  divisionsQuery,
  finishedMatchesQuery,
  hallTablesQuery,
  openMatchesQuery,
  planRowsQuery,
  tournamentQuery,
} from "@/queries";
import type { MatchDetails } from "@/types/db";
import { cn } from "@/utils/cn";
import { dragUnderPointer } from "@/utils/dragUnderPointer";
import { divisionStart, matchMinutes } from "../lib/forecast";
import { completeRow, doubleBooked, isFixed, moveTo, proposal, roundUp, slotOf, timeOf } from "../lib/grid";
import { useNow } from "@/hooks/useNow";
import { useForecast } from "../hooks/useForecast";

const dayFormat = new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "long" });
const lastName = (p: MatchDetails["player1"]) => p?.last_name ?? "";
const short = (m: MatchDetails) =>
  m.player1 && m.player2 ? `${lastName(m.player1)} – ${lastName(m.player2)}` : "steht noch nicht fest";

export function ScheduleGrid({ readOnly = false }: { readOnly?: boolean }) {
  const { data: tournament } = useSuspenseQuery(tournamentQuery);
  const { data: divisions } = useSuspenseQuery(divisionsQuery);
  const { data: open } = useSuspenseQuery(openMatchesQuery);
  const { data: finished } = useSuspenseQuery(finishedMatchesQuery);
  const { data: emptyRows } = useSuspenseQuery(planRowsQuery);
  const forecast = useForecast();
  const now = useNow(60_000);
  const [division, setDivision] = useState("all");
  const [draggedId, setDraggedId] = useState<number>();
  const plan = useMutation({ mutationFn: (slots: PlanSlot_Deserialize[]) => commands.planMatches(slots) });
  const addRow = useMutation({ mutationFn: (at: string) => commands.addPlanRow(at) });
  /** Takes the matches out, and with them the rows that are empty then. */
  const clear = useMutation({
    mutationFn: ({ matches, rows }: { matches: MatchDetails[]; rows: string[] }) =>
      commands.clearPlan(
        matches.map((m) => m.match.id),
        rows,
      ),
  });
  const { data: hallTables } = useSuspenseQuery(hallTablesQuery);
  const locked = new Set(hallTables.flatMap((t) => (t.locked ? [t.number] : [])));

  const tableCount = tournament.table_number || 10;
  const tables = Array.from({ length: tableCount }, (_, index) => index + 1);
  const all = [...open, ...finished];
  const planned = all.filter((m) => m.match.planned_at);
  const inFilter = (m: MatchDetails) => division === "all" || String(m.match.division_id) === division;
  const unplanned = open
    .filter((m) => !m.match.planned_at && !m.match.table_name && m.match.bracket !== "rematch" && inFilter(m))
    .toSorted(queueOrder);
  const rows = [...new Set([...planned.map((m) => m.match.planned_at!), ...(readOnly ? [] : emptyRows)])].toSorted();
  const clearable = planned.filter((m) => inFilter(m) && !isFixed(m));
  // An empty row belongs to no class, so clearing a single class leaves the other empty ones.
  const clearableRows = [...(division === "all" ? emptyRows : []), ...clearable.map((m) => m.match.planned_at!)];
  const rowOf = (at: string) => planned.filter((m) => m.match.planned_at === at);
  const days = [...new Set(rows.map((at) => at.slice(0, 10)))];

  const nextRow = () => {
    const last = rows.at(-1);
    if (last) {
      const minutes = Math.max(...rowOf(last).map((m) => matchMinutes(m.division!, m.match.match_type === "ko")), 20);
      return slotOf(timeOf(last) + minutes * 60_000);
    }
    const starts = divisions
      .filter((d) => division === "all" || String(d.id) === division)
      .map(divisionStart)
      .filter(Boolean);
    return slotOf(starts.length > 0 ? Math.min(...starts) : roundUp(now));
  };

  const dragged = all.find((m) => m.match.id === draggedId);
  const onDragStart = ({ active }: DragStartEvent) => setDraggedId(Number(String(active.id).replace("plan-", "")));
  const onDragEnd = ({ over }: DragEndEvent) => {
    setDraggedId(undefined);
    if (!over || !dragged) return;
    const [kind, at, table] = String(over.id).split("|");
    const slots =
      kind === "cell"
        ? moveTo(dragged, at, Number(table), planned)
        : dragged.match.planned_at
          ? [{ match_id: dragged.match.id, at: null, table: null }]
          : [];
    if (slots.length > 0) plan.mutate(slots);
  };

  const divisionOptions = { all: "Alle Klassen", ...Object.fromEntries(divisions.map((d) => [String(d.id), d.name])) };

  return (
    <DragArea
      modifiers={[dragUnderPointer]}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => setDraggedId(undefined)}
    >
      {!readOnly && (
        <div className="mb-4 flex flex-wrap items-center gap-2 print:hidden">
          <OptionSelect
            options={divisionOptions}
            value={division}
            onValueChange={setDivision}
            className="w-56"
            aria-label="Klasse für den Zeitplan"
          />
          <AddRow defaultValue={nextRow()} onAdd={addRow.mutate} />
          <Button
            variant="outline"
            disabled={unplanned.length === 0 || plan.isPending}
            onClick={() => plan.mutate(proposal(unplanned, forecast, planned))}
          >
            <Sparkles />
            Vorschlag übernehmen
          </Button>
          <ConfirmButton
            disabled={clearableRows.length === 0}
            title="Zeitplan leeren?"
            description="Die offenen Spiele werden aus dem Zeitplan genommen. Laufende und gespielte Spiele bleiben stehen."
            confirmLabel="Leeren"
            onConfirm={() => clear.mutate({ matches: clearable, rows: clearableRows })}
          >
            Zeitplan leeren
          </ConfirmButton>
        </div>
      )}

      <div className="flex items-start gap-6">
        {!readOnly && <Unplanned matches={unplanned} />}
        <div className="min-w-0 flex-1 overflow-x-auto pb-2">
          {rows.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">
              Noch kein Zeitplan. Füge eine Uhrzeit hinzu und zieh Spiele in die Tische, oder übernimm den Vorschlag.
            </p>
          ) : (
            <table className="border-separate border-spacing-1 text-xs" aria-label="Zeitplan">
              <thead>
                <tr>
                  <th className="w-16" />
                  {tables.map((table) => (
                    <th key={table} className="min-w-36 font-medium text-muted-foreground">
                      Tisch {table}
                      {locked.has(table) && <span className="font-normal"> · gesperrt</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              {days.map((day) => (
                <tbody key={day}>
                  {days.length > 1 && (
                    <tr>
                      <th colSpan={tableCount + 1} className="pt-3 text-left text-sm font-semibold">
                        {dayFormat.format(new Date(day))}
                      </th>
                    </tr>
                  )}
                  {rows
                    .filter((at) => at.startsWith(day))
                    .map((at) => {
                      const row = rowOf(at);
                      const clashes = doubleBooked(row.filter((m) => !m.match.done));
                      const fill = (from: number) =>
                        plan.mutate(completeRow(at, row, from, tableCount, unplanned, locked));
                      return (
                        <tr key={at} data-testid={`row-${at.slice(11)}`}>
                          <th className="pr-2 text-left align-middle font-semibold tabular-nums">
                            <div className="flex items-center gap-1">
                              {at.slice(11)}
                              {!readOnly && (
                                <MoreActions
                                  label={`Zeile ${at.slice(11)} Aktionen`}
                                  actions={[
                                    { label: "Zeile vervollständigen", onSelect: () => fill(1) },
                                    {
                                      label: "Zeile leeren",
                                      onSelect: () => clear.mutate({ matches: row, rows: [at] }),
                                    },
                                  ]}
                                />
                              )}
                            </div>
                          </th>
                          {tables.map((table) => {
                            const match = row.find((m) => m.match.planned_table === table);
                            return (
                              <Cell
                                key={table}
                                id={`cell|${at}|${table}`}
                                match={match}
                                clash={!!match && clashes.has(match.match.id)}
                                readOnly={readOnly}
                                unplanned={unplanned}
                                onPick={(id) => plan.mutate([{ match_id: id, at, table }])}
                                onFill={() => fill(table)}
                                onRemove={() => {
                                  if (match) plan.mutate([{ match_id: match.match.id, at: null, table: null }]);
                                }}
                              />
                            );
                          })}
                        </tr>
                      );
                    })}
                </tbody>
              ))}
            </table>
          )}
        </div>
      </div>
      <DragOverlay dropAnimation={null}>
        {dragged && (
          <div className="w-56 cursor-grabbing rounded-md border bg-popover px-2 py-1 text-xs shadow-lg">
            <ChipText match={dragged} />
          </div>
        )}
      </DragOverlay>
    </DragArea>
  );
}

function AddRow({ defaultValue, onAdd }: { defaultValue: string; onAdd: (at: string) => void }) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(defaultValue.slice(0, 10));
  const [time, setTime] = useState(defaultValue.slice(11));
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setDate(defaultValue.slice(0, 10));
          setTime(defaultValue.slice(11));
        }
      }}
    >
      <PopoverTrigger render={<Button variant="outline" />}>
        <Plus />
        Uhrzeit hinzufügen
      </PopoverTrigger>
      <PopoverContent className="flex w-72 flex-col gap-2">
        <Input type="date" aria-label="Tag" value={date} onChange={(e) => setDate(e.target.value)} />
        <Input type="time" aria-label="Uhrzeit" value={time} onChange={(e) => setTime(e.target.value)} />
        <Button
          disabled={!date || !time}
          onClick={() => {
            onAdd(`${date}T${time}`);
            setOpen(false);
          }}
        >
          Hinzufügen
        </Button>
      </PopoverContent>
    </Popover>
  );
}

function Unplanned({ matches }: { matches: MatchDetails[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: "unplanned", data: { label: "Nicht eingeplant" } });
  return (
    <div
      ref={setNodeRef}
      className={cn("flex w-64 shrink-0 flex-col gap-1.5 rounded-xl border p-3", isOver && "ring-2 ring-primary/40")}
    >
      <h2 className="text-sm font-medium">Nicht eingeplant ({matches.length})</h2>
      <div className="flex max-h-[60vh] flex-col gap-1.5 overflow-y-auto">
        {matches.map((m) => (
          <PlanChip key={m.match.id} match={m} />
        ))}
        {matches.length === 0 && <p className="py-4 text-xs text-muted-foreground">Alles eingeplant.</p>}
      </div>
    </div>
  );
}

function PlanChip({
  match,
  clash = false,
  readOnly = false,
}: {
  match: MatchDetails;
  clash?: boolean;
  readOnly?: boolean;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `plan-${match.match.id}`,
    data: { label: short(match) },
    disabled: readOnly || isFixed(match),
  });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      data-testid={`plan-${match.match.id}`}
      title={clash ? "Ein Spieler ist in dieser Zeile doppelt eingeplant" : undefined}
      className={cn(
        "touch-none rounded-md border bg-card px-2 py-1 text-left text-xs select-none",
        !readOnly && !isFixed(match) && "cursor-grab active:cursor-grabbing",
        match.match.done && "opacity-50",
        clash && "border-destructive bg-destructive/10",
        isDragging && "opacity-40",
      )}
    >
      <ChipText match={match} />
    </div>
  );
}

function ChipText({ match }: { match: MatchDetails }) {
  return (
    <>
      <div className="truncate text-muted-foreground">
        {match.division?.name} · {stageLabel(match)}
        {match.match.table_name && " · läuft"}
      </div>
      <div className="truncate font-medium">{short(match)}</div>
    </>
  );
}

type CellProps = {
  id: string;
  match: MatchDetails | undefined;
  clash: boolean;
  readOnly: boolean;
  unplanned: MatchDetails[];
  onPick: (matchId: number) => void;
  onFill: () => void;
  onRemove: () => void;
};

function Cell({ id, match, clash, readOnly, unplanned, onPick, onFill, onRemove }: CellProps) {
  const label = `Tisch ${id.split("|")[2]} um ${id.split("|")[1].slice(11)}`;
  const { setNodeRef, isOver } = useDroppable({
    id,
    data: { label },
    disabled: readOnly || (!!match && isFixed(match)),
  });
  const [open, setOpen] = useState(false);
  const actions = [
    { label: "Zeile ab hier vervollständigen", onSelect: onFill },
    match && !isFixed(match) && { label: "Aus dem Zeitplan nehmen", onSelect: onRemove },
  ];
  return (
    <td
      ref={setNodeRef}
      className={cn("h-12 rounded-md align-top", isOver && "bg-primary/10", !match && "border border-dashed")}
    >
      {readOnly ? (
        match && <PlanChip match={match} readOnly />
      ) : (
        <ContextActions actions={actions} render={<div className="group relative h-full" />}>
          {match ? (
            <>
              <PlanChip match={match} clash={clash} />
              {!isFixed(match) && (
                <button
                  type="button"
                  aria-label={`${label} leeren`}
                  onClick={onRemove}
                  className="absolute top-0.5 right-0.5 hidden rounded p-0.5 text-muted-foreground group-hover:block hover:bg-muted"
                >
                  <X className="size-3" />
                </button>
              )}
            </>
          ) : (
            <Popover open={open} onOpenChange={setOpen}>
              <PopoverTrigger
                render={
                  <button
                    type="button"
                    aria-label={label}
                    className="h-full min-h-11 w-full rounded-md hover:bg-muted"
                  />
                }
              />
              <PopoverContent className="flex max-h-80 w-72 flex-col gap-1 overflow-y-auto p-2">
                {unplanned.length === 0 && (
                  <p className="p-2 text-xs text-muted-foreground">Keine Spiele mehr offen.</p>
                )}
                {unplanned.map((m) => (
                  <button
                    key={m.match.id}
                    type="button"
                    data-testid={`pick-${m.match.id}`}
                    onClick={() => {
                      onPick(m.match.id);
                      setOpen(false);
                    }}
                    className="rounded-md px-2 py-1 text-left text-xs hover:bg-muted"
                  >
                    <div className="text-muted-foreground">
                      {m.division?.name} · {stageLabel(m)}
                    </div>
                    <div className="font-medium">{short(m)}</div>
                  </button>
                ))}
              </PopoverContent>
            </Popover>
          )}
        </ContextActions>
      )}
    </td>
  );
}
