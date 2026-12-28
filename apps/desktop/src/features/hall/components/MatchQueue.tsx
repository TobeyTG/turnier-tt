import { useEffect, useState } from "react";
import { useDraggable } from "@dnd-kit/core";
import { ListFilter, PanelLeftClose, PanelLeftOpen, Search } from "lucide-react";
import { type Actions, ContextActions } from "@/components/ActionMenu";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useStored } from "@/hooks/useStored";
import type { MatchDetails } from "@/types/db";
import { cn } from "@/utils/cn";
import { playerName } from "@/utils/format";
import { matchesSearch } from "@/utils/search";
import { matchSearchText, stageLabel } from "@/features/matches/lib/status";
import { formatTime } from "@/features/schedule/lib/formatTime";
import type { Planned } from "@/features/schedule/lib/forecast";
import { isBusy, restMinutes } from "../lib/fillTables";

interface MatchQueueProps {
  matches: MatchDetails[];
  actionsOf: (match: MatchDetails) => Actions;
  busyPlayers: Set<number>;
  lastPlayed: ReadonlyMap<number, number>;
  planned: ReadonlyMap<number, Planned>;
  toolbar: React.ReactNode;
  /** The class the queue is limited to. */
  only: string | undefined;
}

export function MatchQueue({ matches, actionsOf, busyPlayers, lastPlayed, planned, toolbar, only }: MatchQueueProps) {
  const [now, setNow] = useState(() => Date.now() / 1000);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now() / 1000), 30_000);
    return () => clearInterval(id);
  }, []);
  const [search, setSearch] = useState("");
  const shown = search.trim() ? matches.filter((m) => matchesSearch(matchSearchText(m), search)) : matches;
  const [stored, setStored] = useStored("hall-queue");
  const closed = !!stored;
  const label = closed
    ? `Warteschlange aufklappen, ${matches.length} Spiele bereit${only ? `, nur ${only}` : ""}`
    : "Warteschlange zuklappen";
  return (
    <Card
      className={cn(
        "relative shrink-0 self-stretch transition-[width] duration-200 ease-linear motion-reduce:transition-none",
        closed ? "w-11" : "w-96",
      )}
    >
      {/* One button for both, so that the keyboard stays on it. */}
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="ghost"
              size={closed ? "default" : "icon-sm"}
              // The icon stays at the edge that moves, and ends in the middle of the strip.
              className={cn(
                "absolute z-10 transition-colors",
                closed ? "inset-y-0 right-0 h-auto w-11 flex-col justify-start gap-3 px-0 pt-5.5" : "top-4 right-2",
              )}
              aria-label={label}
              onClick={() => setStored(closed ? null : "closed")}
            />
          }
        >
          {closed ? <PanelLeftOpen /> : <PanelLeftClose />}
          {closed && (
            <>
              <span className="animate-in tabular-nums duration-200 fade-in">{matches.length}</span>
              {only && <ListFilter className="animate-in text-primary duration-200 fade-in" />}
            </>
          )}
        </TooltipTrigger>
        {/* Gone at once: its text changes with the click. */}
        <TooltipContent side="right" align={closed ? "start" : "center"} className="data-closed:animate-none">
          {label}
        </TooltipContent>
      </Tooltip>
      {/* Stays where it is and fades while the edge passes over it. Closed, it must not make the page longer. */}
      <div
        className={cn(
          "flex min-h-0 w-96 flex-1 flex-col gap-(--card-spacing) transition-[opacity,visibility] duration-200 motion-reduce:transition-none",
          closed && "invisible absolute inset-y-(--card-spacing) left-0 opacity-0",
        )}
      >
        <CardHeader>
          <CardTitle>Warteschlange</CardTitle>
          <CardDescription>{matches.length} Spiele bereit</CardDescription>
          {toolbar}
          <InputGroup>
            <InputGroupAddon>
              <Search />
            </InputGroupAddon>
            <InputGroupInput
              placeholder="Spieler oder Verein suchen…"
              aria-label="Warteschlange durchsuchen"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </InputGroup>
        </CardHeader>
        <CardContent className="min-h-0 flex-1">
          <ScrollArea className="h-full">
            <div className="flex flex-col gap-1.5 pr-3">
              {shown.map((match) => (
                <QueueItem
                  key={match.match.id}
                  match={match}
                  actions={actionsOf(match)}
                  busy={isBusy(match, busyPlayers)}
                  rest={restMinutes(match, lastPlayed, now)}
                  planned={planned.get(match.match.id)}
                />
              ))}
              {shown.length === 0 && (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  {matches.length === 0 ? "Keine Spiele offen" : `Kein Treffer für „${search.trim()}“`}
                </p>
              )}
            </div>
          </ScrollArea>
        </CardContent>
      </div>
    </Card>
  );
}

function QueueItem({
  match,
  actions,
  busy,
  rest,
  planned,
}: {
  match: MatchDetails;
  actions: Actions;
  busy: boolean;
  rest: number | undefined;
  planned: Planned | undefined;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `match-${match.match.id}`,
    data: { label: `${playerName(match.player1, match.partner1)} – ${playerName(match.player2, match.partner2)}` },
    disabled: busy,
  });
  return (
    <ContextActions
      actions={actions}
      render={
        <div
          ref={setNodeRef}
          {...listeners}
          {...attributes}
          data-testid={`match-${match.match.id}`}
          className={cn(
            "touch-none rounded-lg border px-3 py-2 text-sm select-none",
            busy ? "cursor-not-allowed opacity-60" : "cursor-grab hover:bg-muted active:cursor-grabbing",
            isDragging && "opacity-40",
          )}
        />
      }
    >
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="truncate">
          {match.division?.name} · {stageLabel(match)}
        </span>
        <div className="flex shrink-0 gap-1">
          {sameClub(match) && <StatusBadge tone="muted">gleicher Verein</StatusBadge>}
          {busy ? (
            <StatusBadge tone="warning">Spieler beschäftigt</StatusBadge>
          ) : (
            rest !== undefined && <StatusBadge tone="neutral">{restLabel(rest)}</StatusBadge>
          )}
        </div>
      </div>
      <div className="mt-0.5 flex items-baseline justify-between gap-2">
        <span className="font-medium">
          {playerName(match.player1, match.partner1)} – {playerName(match.player2, match.partner2)}
        </span>
        {match.match.planned_at ? (
          <span className="shrink-0 text-xs font-medium text-primary tabular-nums" title="Laut Zeitplan">
            {formatTime(new Date(match.match.planned_at).getTime())} · T{match.match.planned_table}
          </span>
        ) : (
          planned && (
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums" title="Geschätzt">
              ≈ {formatTime(planned.start)}
            </span>
          )
        )}
      </div>
    </ContextActions>
  );
}

const restLabel = (minutes: number) => (minutes === 0 ? "gerade gespielt" : `seit ${minutes} min Pause`);

const sameClub = ({ player1, player2 }: MatchDetails) => !!player1?.club && player1.club === player2?.club;
