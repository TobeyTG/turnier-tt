"use client";
import { useMemo } from "react";
import { cn } from "@/lib/utils";
import type { Match, MatchSet, Player } from "@/types/server";
import { calcuateWinLossRatioSet } from "@/utils/matchUtils";

interface MatchCardProps {
  match: Match;
  player1: Player;
  player2: Player;
  sets: MatchSet[];
}

export default function MatchCard({ match, player1, player2, sets }: MatchCardProps) {
  const winLossSet = useMemo(() => {
    if (player1 && player2) {
      return calcuateWinLossRatioSet(
        [
          {
            match: match,
            sets: sets,
            player1: player1,
            player2: player2,
            group: null,
          },
        ],
        player1.id,
      );
    }
    return [0, 0];
  }, [match, player1, player2, sets]);

  const rows = [
    { player: player1, sets: winLossSet[0] },
    { player: player2, sets: winLossSet[1] },
  ];
  const running = !match.done && !!match.table_name && !!player1 && !!player2;
  return (
    <div className="rounded-lg border text-sm">
      {rows.map(({ player, sets: won }, i) => {
        const winner = !!player && match.winner === player.id;
        const loser = !!match.winner && !winner;
        return (
          <div
            key={i}
            className={cn(
              "flex items-center justify-between gap-2 px-3 py-1.5",
              i === 1 && "border-t",
              loser && "text-muted-foreground",
            )}
          >
            <span className={cn("truncate", winner && "font-semibold", !player && "text-muted-foreground")}>
              {player ? `${player.first_name} ${player.last_name}` : "offen"}
            </span>
            {match.done && <span className={cn("tabular-nums", winner && "font-semibold")}>{won}</span>}
          </div>
        );
      })}
      {(match.walkover || running) && (
        <div className="border-t px-3 py-1 text-xs text-muted-foreground">
          {match.walkover ? "kampflos" : `läuft an Tisch ${match.table_name}`}
        </div>
      )}
    </div>
  );
}
