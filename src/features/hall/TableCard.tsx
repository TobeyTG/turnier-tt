import { useDroppable } from "@dnd-kit/core";
import { useMutation } from "@tanstack/react-query";
import { Lock, MoreHorizontal } from "lucide-react";
import { commands } from "@/bindings";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useNow } from "@/hooks/useNow";
import type { MatchDetails } from "@/types/db";
import { cn } from "@/utils/cn";
import { playerName } from "@/utils/format";
import { printMatchSheet } from "./print";

interface TableCardProps {
  number: number;
  match: MatchDetails | undefined;
  locked: boolean;
  printer: string;
  onToggleLock: () => void;
  onOpen: (matchId: number) => void;
}

/** One table of the hall: free, running (with clock) or locked. Takes dropped matches. */
export function TableCard({ number, match, locked, printer, onToggleLock, onOpen }: TableCardProps) {
  const { setNodeRef, isOver } = useDroppable({ id: `table-${number}`, disabled: locked || !!match });
  const release = useMutation({ mutationFn: (matchId: number) => commands.assignTable(matchId, null) });
  const reprint = useMutation({ mutationFn: (matchId: number) => printMatchSheet(matchId, printer) });

  return (
    <Card
      ref={setNodeRef}
      size="sm"
      data-testid={`table-${number}`}
      onClick={() => match && onOpen(match.match.id)}
      className={cn(
        "min-h-36 transition-shadow",
        match && "cursor-pointer hover:ring-2 hover:ring-primary/40",
        isOver && "ring-2 ring-primary",
        locked && "opacity-60",
      )}
    >
      <CardHeader>
        <CardTitle className="flex items-center gap-2 font-heading text-xl">
          Tisch {number}
          {locked && <Lock className="size-4 text-muted-foreground" />}
        </CardTitle>
        <CardAction onClick={(event) => event.stopPropagation()}>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button variant="ghost" size="icon-sm" aria-label={`Tisch ${number} Aktionen`} />}
            >
              <MoreHorizontal />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {match && (
                <DropdownMenuItem onClick={() => release.mutate(match.match.id)}>Spiel zurücknehmen</DropdownMenuItem>
              )}
              {match && (
                <DropdownMenuItem onClick={() => reprint.mutate(match.match.id)}>
                  Schiedsrichterzettel drucken
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={onToggleLock} disabled={!!match}>
                {locked ? "Tisch freigeben" : "Tisch sperren"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-1 text-sm">
        {match ? (
          <>
            <span className="font-medium">{playerName(match.player1)}</span>
            <span className="font-medium">{playerName(match.player2)}</span>
            <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground">
              <span className="truncate">{match.division?.name}</span>
              <Clock since={match.match.match_date} />
            </div>
          </>
        ) : (
          <div>
            {locked ? <StatusBadge tone="muted">gesperrt</StatusBadge> : <StatusBadge tone="neutral">frei</StatusBadge>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Clock({ since }: { since: string | null }) {
  const now = useNow();
  if (!since) return null;
  const seconds = Math.max(0, Math.floor((now - new Date(since).getTime()) / 1000));
  return (
    <span className="font-medium text-primary tabular-nums">
      {String(Math.floor(seconds / 60)).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")}
    </span>
  );
}
