import { useSuspenseQuery } from "@tanstack/react-query";
import { GitBranch } from "lucide-react";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { roundLabel } from "@/features/matches/status";
import { koMatchesQuery } from "@/queries";
import type { MatchDetails } from "@/types/db";
import { cn } from "@/utils/cn";
import { playerName } from "@/utils/format";

interface BracketProps {
  divisionId: number;
  onMatchClick?: (matchId: number) => void;
}

/** The KO tree, one column per round; matches are ordered so each pair feeds the match beside it. */
export function Bracket({ divisionId, onMatchClick }: BracketProps) {
  const { data: matches } = useSuspenseQuery(koMatchesQuery(divisionId));
  if (matches.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <GitBranch />
          </EmptyMedia>
          <EmptyTitle>Noch kein KO-Baum</EmptyTitle>
          <EmptyDescription>Nach der Gruppenphase oben auslosen.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const rounds = Math.max(...matches.map((m) => m.match.round ?? 0));
  const thirdPlace = matches.find((m) => m.match.third_place);
  const columns = bracketColumns(
    matches.filter((m) => !m.match.third_place),
    rounds,
  );

  return (
    <div className="overflow-x-auto pb-2">
      <div className="flex min-w-max gap-8">
        {columns.map((column, index) => (
          <div key={index} className="flex w-60 flex-col">
            <h3 className="mb-3 text-sm font-medium text-muted-foreground">{roundLabel(rounds - index, rounds)}</h3>
            <div className="flex flex-1 flex-col justify-around gap-3">
              {column.map((match) => (
                <BracketMatch key={match.match.id} match={match} onClick={onMatchClick} />
              ))}
            </div>
            {thirdPlace && index === columns.length - 1 && (
              <div className="mt-8">
                <h3 className="mb-3 text-sm font-medium text-muted-foreground">Spiel um Platz 3</h3>
                <BracketMatch match={thirdPlace} onClick={onMatchClick} />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Orders each round by walking the tree from the final, children sorted by id (the lower id feeds slot 1). */
function bracketColumns(matches: MatchDetails[], rounds: number): MatchDetails[][] {
  const children = new Map<number, MatchDetails[]>();
  for (const match of matches) {
    const parent = match.match.parent_match_id;
    if (parent !== null) children.set(parent, [...(children.get(parent) ?? []), match]);
  }
  let level = matches.filter((m) => m.match.parent_match_id === null);
  const levels = [level];
  for (let round = 1; round < rounds; round++) {
    level = level.flatMap((m) => (children.get(m.match.id) ?? []).toSorted((a, b) => a.match.id - b.match.id));
    levels.unshift(level);
  }
  return levels;
}

function BracketMatch({ match, onClick }: { match: MatchDetails; onClick?: (matchId: number) => void }) {
  const playable = !!match.player1 && !!match.player2;
  const won = (playerId: number | undefined) => playerId !== undefined && match.match.winner === playerId;
  const sets = (side: "player1" | "player2") =>
    match.sets.filter((set) =>
      side === "player1" ? set.player1_score > set.player2_score : set.player2_score > set.player1_score,
    ).length;

  return (
    <button
      type="button"
      disabled={!onClick || !playable}
      onClick={() => onClick?.(match.match.id)}
      className="rounded-xl border bg-card text-left text-sm shadow-xs enabled:hover:border-primary"
    >
      {(["player1", "player2"] as const).map((side, index) => {
        const player = match[side];
        return (
          <div
            key={side}
            className={cn(
              "flex items-center justify-between gap-2 px-3 py-1.5",
              index === 0 && "border-b",
              won(player?.id) && "font-semibold text-primary",
              !player && "text-muted-foreground",
            )}
          >
            <span className="truncate">
              {player
                ? playerName(player, match[side === "player1" ? "partner1" : "partner2"])
                : match.match.done
                  ? "Freilos"
                  : "offen"}
            </span>
            {match.sets.length > 0 && <span className="tabular-nums">{sets(side)}</span>}
          </div>
        );
      })}
    </button>
  );
}
