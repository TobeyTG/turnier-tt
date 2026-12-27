import { useDroppable } from "@dnd-kit/core";
import { Lock } from "lucide-react";
import { ContextActions, MoreActions } from "@/components/ActionMenu";
import { useMatchCommands } from "@/features/matches/hooks/useMatchCommands";
import { useNow } from "@/hooks/useNow";
import type { MatchDetails } from "@/types/db";
import { cn } from "@/utils/cn";
import { playerName } from "@/utils/format";
import { useCanAnnounce } from "../hooks/useCanAnnounce";
import { announce } from "../lib/announce";

interface TableCardProps {
  number: number;
  match: MatchDetails | undefined;
  locked: boolean;
  /** Undefined while no other table is free. */
  onMove: (() => void) | undefined;
  onToggleLock: () => void;
  onOpen: (matchId: number) => void;
}

export function TableCard({ number, match, locked, onMove, onToggleLock, onOpen }: TableCardProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `table-${number}`,
    data: { label: `Tisch ${number}` },
    disabled: locked || !!match,
  });
  const { release, printSheet } = useMatchCommands();
  const canAnnounce = useCanAnnounce();

  const actions = [
    match && { label: "Spiel zurücknehmen", onSelect: () => release(match.match.id) },
    match && {
      label: onMove ? "An anderen Tisch legen…" : "An anderen Tisch legen: keiner frei",
      onSelect: () => onMove?.(),
      disabled: !onMove,
    },
    match && { label: "Schiedsrichterzettel drucken", onSelect: () => printSheet(match.match.id) },
    match && canAnnounce && { label: "Noch einmal ausrufen", onSelect: () => announce(match, String(number)) },
    { label: locked ? "Tisch freigeben" : "Tisch sperren", onSelect: onToggleLock },
  ];

  return (
    <div ref={setNodeRef} className="@container" data-testid={`table-${number}`}>
      <ContextActions actions={actions} render={<div className="flex flex-col gap-2" />}>
        <div className="flex items-center gap-2 @max-[9rem]:gap-1">
          <span className="truncate font-heading text-lg font-semibold">
            <span className="@max-[9rem]:sr-only">Tisch </span>
            {number}
          </span>
          {locked && <Lock className="size-4 shrink-0 text-muted-foreground @max-[9rem]:size-3" />}
          <span className={cn("ml-auto", locked ? "@max-[7.5rem]:invisible" : "@max-[6rem]:invisible")}>
            {match && <Clock since={match.match.match_date} />}
          </span>
          <MoreActions actions={actions} label={`Tisch ${number} Aktionen`} />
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
            locked && !match && "opacity-40 grayscale",
          )}
        >
          <span className="absolute inset-x-0 top-1/2 h-px bg-white/80" />
          <span className="absolute inset-y-0 left-1/2 w-1.5 -translate-x-1/2 bg-neutral-300 shadow-[0_0_4px_rgb(0_0_0/0.5)]" />
          {match && (
            <>
              <TableSide player={match.player1} partner={match.partner1} />
              <TableSide player={match.player2} partner={match.partner2} />
            </>
          )}
        </button>
        {match && <span className="truncate text-xs text-muted-foreground">{match.division?.name}</span>}
      </ContextActions>
    </div>
  );
}

function TableSide({ player, partner }: { player: MatchDetails["player1"]; partner: MatchDetails["partner1"] }) {
  return (
    <span className="relative z-10 flex min-w-0 items-center justify-center px-1">
      <span
        title={playerName(player, partner)}
        className="flex min-w-0 flex-col rounded-md bg-black/45 px-1.5 py-1 leading-tight @max-[9rem]:px-1 @max-[9rem]:py-0.5"
      >
        <span className="truncate text-sm font-semibold @max-[9rem]:text-xs">{player?.last_name}</span>
        <span className={cn("truncate text-xs text-white/80", !partner && "@max-[9rem]:hidden")}>
          {partner ? partner.last_name : player?.first_name}
        </span>
      </span>
    </span>
  );
}

function Clock({ since }: { since: string | null }) {
  const now = useNow();
  if (!since) return null;
  const seconds = Math.max(0, Math.floor((now - new Date(since).getTime()) / 1000));
  return (
    <span className="text-sm font-medium text-primary tabular-nums @max-[9rem]:text-xs">
      {String(Math.floor(seconds / 60)).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")}
    </span>
  );
}
