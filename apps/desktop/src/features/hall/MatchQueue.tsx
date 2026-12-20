import { useEffect, useState } from "react";
import { useDraggable } from "@dnd-kit/core";
import { StatusBadge } from "@/components/StatusBadge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { MatchDetails } from "@/types/db";
import { cn } from "@/utils/cn";
import { playerName } from "@/utils/format";
import { stageLabel } from "@/features/matches/status";
import { isBusy, restMinutes } from "./fillTables";

interface MatchQueueProps {
  matches: MatchDetails[];
  busyPlayers: Set<number>;
  lastPlayed: ReadonlyMap<number, number>;
  toolbar: React.ReactNode;
}

/** Open matches waiting for a table; drag one onto a table to call it. */
export function MatchQueue({ matches, busyPlayers, lastPlayed, toolbar }: MatchQueueProps) {
  const [now, setNow] = useState(() => Date.now() / 1000);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now() / 1000), 30_000);
    return () => clearInterval(id);
  }, []);
  return (
    <Card className="flex w-96 shrink-0 flex-col self-stretch">
      <CardHeader>
        <CardTitle>Warteschlange</CardTitle>
        <CardDescription>{matches.length} Spiele bereit</CardDescription>
        {toolbar}
      </CardHeader>
      <CardContent className="min-h-0 flex-1">
        <ScrollArea className="h-full">
          <div className="flex flex-col gap-1.5 pr-3">
            {matches.map((match) => (
              <QueueItem
                key={match.match.id}
                match={match}
                busy={isBusy(match, busyPlayers)}
                rest={restMinutes(match, lastPlayed, now)}
              />
            ))}
            {matches.length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">Keine Spiele offen</p>
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}

function QueueItem({ match, busy, rest }: { match: MatchDetails; busy: boolean; rest: number | undefined }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `match-${match.match.id}`,
    disabled: busy,
  });
  return (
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
            rest !== undefined && <StatusBadge tone="neutral">Pause {rest} min</StatusBadge>
          )}
        </div>
      </div>
      <div className="mt-0.5 font-medium">
        {playerName(match.player1, match.partner1)} – {playerName(match.player2, match.partner2)}
      </div>
    </div>
  );
}

/** Club mates: worth knowing when picking an umpire or a table. */
const sameClub = ({ player1, player2 }: MatchDetails) => !!player1?.club && player1.club === player2?.club;
