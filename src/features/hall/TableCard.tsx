import { useDroppable } from "@dnd-kit/core";
import { useMutation } from "@tanstack/react-query";
import { Lock, MoreHorizontal } from "lucide-react";
import { commands } from "@/bindings";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useNow } from "@/hooks/useNow";
import type { MatchDetails } from "@/types/db";
import { cn } from "@/utils/cn";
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
    <div ref={setNodeRef} data-testid={`table-${number}`} className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <span className="font-heading text-lg font-semibold">Tisch {number}</span>
        {locked && <Lock className="size-4 text-muted-foreground" />}
        <span className="ml-auto">{match && <Clock since={match.match.match_date} />}</span>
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
      </div>
      <button
        type="button"
        disabled={!match}
        onClick={() => match && onOpen(match.match.id)}
        aria-label={match ? `Ergebnis Tisch ${number} eintragen` : `Tisch ${number} frei`}
        className={cn(
          "relative grid aspect-[274/152.5] grid-cols-2 overflow-hidden rounded-sm border-[3px] border-white bg-table text-white shadow-md ring-1 ring-black/20 transition",
          match && "cursor-pointer hover:brightness-110",
          isOver && "ring-4 ring-primary",
          locked && "opacity-40 grayscale",
        )}
      >
        <span className="absolute inset-x-0 top-1/2 h-px bg-white/80" />
        <span className="absolute inset-y-0 left-1/2 w-1.5 -translate-x-1/2 bg-neutral-300 shadow-[0_0_4px_rgb(0_0_0/0.5)]" />
        {match && (
          <>
            <TableSide player={match.player1} />
            <TableSide player={match.player2} />
          </>
        )}
      </button>
      {match && <span className="truncate text-xs text-muted-foreground">{match.division?.name}</span>}
    </div>
  );
}

function TableSide({ player }: { player: MatchDetails["player1"] }) {
  return (
    <span className="relative z-10 grid min-w-0 place-items-center px-2">
      <span className="flex max-w-full flex-col rounded-md bg-black/45 px-2 py-1 leading-tight">
        <span className="truncate font-semibold">{player?.last_name}</span>
        <span className="truncate text-xs text-white/80">{player?.first_name}</span>
      </span>
    </span>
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
