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

/** The KO tree and, below it, the brackets in which the losers play out the places below. */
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

  // Every bracket's final has no parent: the main one (place 1), then one per placement bracket.
  const roots = matches.filter((m) => m.match.parent_match_id === null).toSorted((a, b) => placeOf(a) - placeOf(b));
  const [main, ...rest] = roots;
  // Byes can leave a placement bracket with nobody to play for it.
  const placementFinals = rest.filter((m) => !m.match.done || m.player1 || m.player2);

  return (
    <div className="flex flex-col gap-10 overflow-x-auto pb-2">
      <Tree
        root={main}
        matches={matches}
        label={(index, rounds) => roundLabel(index + 1, rounds)}
        onMatchClick={onMatchClick}
      />
      {placementFinals.length > 0 && (
        <div className="flex flex-wrap items-start gap-x-12 gap-y-8">
          {placementFinals.map((root) => (
            <Tree
              key={root.match.id}
              root={root}
              matches={matches}
              label={(index, rounds) =>
                index === rounds - 1
                  ? `Spiel um Platz ${placeOf(root)}`
                  : `Platz ${placeOf(root)}+ · Runde ${index + 1}`
              }
              onMatchClick={onMatchClick}
            />
          ))}
        </div>
      )}
    </div>
  );
}

const placeOf = (m: MatchDetails) => m.match.place ?? (m.match.third_place ? 3 : 1);

type TreeProps = {
  root: MatchDetails;
  matches: MatchDetails[];
  label: (index: number, rounds: number) => string;
  onMatchClick?: (matchId: number) => void;
};

/** One bracket, one column per round, its final on the right. */
function Tree({ root, matches, label, onMatchClick }: TreeProps) {
  const columns = bracketColumns(matches, root);
  return (
    <div className="flex min-w-max gap-8">
      {columns.map((column, index) => (
        <div key={index} className="flex w-60 flex-col">
          <h3 className="mb-3 text-sm font-medium text-muted-foreground">{label(index, columns.length)}</h3>
          <div className="flex flex-1 flex-col justify-around gap-3">
            {column.map((match) => (
              <BracketMatch key={match.match.id} match={match} onClick={onMatchClick} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** The rounds below `root`, first round first; each pair of matches feeds the one beside it. */
function bracketColumns(matches: MatchDetails[], root: MatchDetails): MatchDetails[][] {
  const children = new Map<number, MatchDetails[]>();
  for (const match of matches) {
    const parent = match.match.parent_match_id;
    if (parent !== null) children.set(parent, [...(children.get(parent) ?? []), match]);
  }
  const levels = [[root]];
  for (;;) {
    const next = levels[0].flatMap((m) => (children.get(m.match.id) ?? []).toSorted((a, b) => a.match.id - b.match.id));
    if (next.length === 0) return levels;
    levels.unshift(next);
  }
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
