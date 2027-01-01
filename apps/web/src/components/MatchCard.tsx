"use client";
import { cn } from "@/lib/utils";
import { fullName } from "@/utils/format";
import type { Match, MatchSet, Player, TeamGame } from "@/types/server";
import TeamGames from "./TeamGames";
import { calcuateWinLossRatioSet } from "@/utils/matchUtils";

interface MatchCardProps {
  match: Match;
  player1?: Player;
  player2?: Player;
  sets: MatchSet[];
  games?: TeamGame[];
}

export default function MatchCard({ match, player1, player2, sets, games = [] }: MatchCardProps) {
  const winLossSet = player1 ? calcuateWinLossRatioSet([{ match, player1, player2, sets }], player1.id) : [0, 0];

  const rows = [
    { player: player1, sets: winLossSet[0] },
    { player: player2, sets: winLossSet[1] },
  ];
  const running = !match.done && !!match.table_name && !!player1 && !!player2;
  return (
    <div className="rounded-xl border bg-background text-sm shadow-xs">
      {rows.map(({ player, sets: won }, i) => {
        const winner = !!player && match.winner === player.id;
        return (
          <div
            key={i}
            className={cn(
              "flex items-center justify-between gap-2 px-3 py-1.5",
              i === 1 && "border-t",
              winner && "font-semibold text-primary",
              !player && "text-muted-foreground",
            )}
          >
            <span className="min-w-0 wrap-break-word">
              {player ? fullName(player) : match.done ? "Freilos" : "offen"}
            </span>
            {sets.length > 0 && <span className="tabular-nums">{won}</span>}
          </div>
        );
      })}
      {(match.walkover || running) && (
        <div
          className={cn("border-t px-3 py-1 text-xs", running ? "font-medium text-primary" : "text-muted-foreground")}
        >
          {match.walkover ? "kampflos" : `läuft an Tisch ${match.table_name}`}
        </div>
      )}
      {games.length > 0 && (
        <div className="border-t px-3 py-1">
          <TeamGames games={games} />
        </div>
      )}
    </div>
  );
}
