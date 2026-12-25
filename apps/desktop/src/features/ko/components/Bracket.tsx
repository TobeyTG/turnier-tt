import { useSuspenseQuery } from "@tanstack/react-query";
import { GitBranch } from "lucide-react";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { roundLabel } from "@/features/matches/lib/status";
import { koMatchesQuery } from "@/queries";
import { bracketColumns, bracketRoots, placeOf } from "../lib/columns";
import type { MatchDetails } from "@/types/db";
import { cn } from "@/utils/cn";
import { playerName } from "@/utils/format";

interface BracketProps {
  divisionId: number;
  onMatchClick?: (matchId: number) => void;
}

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
          <EmptyDescription>Oben auslosen, bei einer Gruppenphase sobald sie gespielt ist.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  if (matches.some((m) => m.match.bracket)) return <DoubleBracket matches={matches} onMatchClick={onMatchClick} />;

  const { main, placementFinals } = bracketRoots(matches);

  return (
    <div className="flex flex-col gap-10 overflow-x-auto pb-2">
      <Tree
        root={main}
        matches={matches}
        label={(index, rounds) => roundLabel(index + 1, rounds)}
        onMatchClick={onMatchClick}
      />
      <PlacementBrackets roots={placementFinals} matches={matches} onMatchClick={onMatchClick} />
    </div>
  );
}

export function PlacementBrackets({
  roots,
  matches,
  onMatchClick,
}: {
  roots: MatchDetails[];
  matches: MatchDetails[];
  onMatchClick?: (matchId: number) => void;
}) {
  if (roots.length === 0) return null;
  return (
    <div className="flex flex-wrap items-start gap-x-12 gap-y-8">
      {roots.map((root) => (
        <Tree
          key={root.match.id}
          root={root}
          matches={matches}
          label={(index, rounds) =>
            index === rounds - 1 ? `Spiel um Platz ${placeOf(root)}` : `Platz ${placeOf(root)}+ · Runde ${index + 1}`
          }
          onMatchClick={onMatchClick}
        />
      ))}
    </div>
  );
}

function DoubleBracket({
  matches,
  onMatchClick,
}: {
  matches: MatchDetails[];
  onMatchClick?: (matchId: number) => void;
}) {
  const final = matches.find((m) => m.match.bracket === "final")!;
  const rematch = matches.find((m) => m.match.bracket === "rematch");
  const winners = matches.find((m) => !m.match.bracket && m.match.parent_match_id === final.match.id)!;
  const losers = new Map<number, MatchDetails[]>();
  for (const m of matches.filter((m) => m.match.bracket === "losers").toSorted((a, b) => a.match.id - b.match.id)) {
    const round = m.match.round ?? 0;
    losers.set(round, [...(losers.get(round) ?? []), m]);
  }
  const rounds = [...losers.keys()].toSorted((a, b) => a - b);
  const finals = [
    { label: "Finale", match: final },
    // Not needed when the unbeaten player won the final.
    ...(rematch && !(rematch.match.done && !rematch.player2)
      ? [
          {
            label: rematch.match.done || rematch.player2 ? "Finale, Rückspiel" : "Rückspiel, falls nötig",
            match: rematch,
          },
        ]
      : []),
  ];

  return (
    <div className="flex flex-col gap-10 overflow-x-auto pb-2">
      <Tree
        root={winners}
        matches={matches}
        label={(index, count) => `Hauptrunde · ${roundLabel(index + 1, count)}`}
        onMatchClick={onMatchClick}
      />
      <div className="flex min-w-max gap-8">
        {rounds.map((round, index) => (
          <div key={round} className="flex w-60 flex-col">
            <h3 className="mb-3 text-sm font-medium text-muted-foreground">
              {index === rounds.length - 1 ? "Verliererrunde · Finale" : `Verliererrunde · Runde ${index + 1}`}
            </h3>
            <div className="flex flex-1 flex-col justify-around gap-3">
              {losers.get(round)!.map((match) => (
                <BracketMatch key={match.match.id} match={match} onClick={onMatchClick} />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="flex min-w-max gap-8">
        {finals.map(({ label, match }) => (
          <div key={match.match.id} className="flex w-60 flex-col">
            <h3 className="mb-3 text-sm font-medium text-muted-foreground">{label}</h3>
            <BracketMatch match={match} onClick={onMatchClick} />
          </div>
        ))}
      </div>
    </div>
  );
}

type TreeProps = {
  root: MatchDetails;
  matches: MatchDetails[];
  label: (index: number, rounds: number) => string;
  onMatchClick?: (matchId: number) => void;
};

function Tree({ root, matches, label, onMatchClick }: TreeProps) {
  const columns = bracketColumns(matches, root);
  return <Rounds columns={columns} label={(index) => label(index, columns.length)} onMatchClick={onMatchClick} />;
}

interface RoundsProps {
  columns: MatchDetails[][];
  label: (index: number) => string;
  onMatchClick?: (matchId: number) => void;
  /** The page a match of the first round shown comes from. */
  note?: (matchId: number) => number | undefined;
}

export function Rounds({ columns, label, onMatchClick, note }: RoundsProps) {
  return (
    <div className="flex min-w-max gap-8">
      {columns.map((column, index) => (
        <div key={index} className="flex w-60 flex-col">
          <h3 className="mb-3 text-sm font-medium text-muted-foreground">{label(index)}</h3>
          <div className="flex flex-1 flex-col justify-around gap-3">
            {column.map((match) => (
              <div key={match.match.id} className="flex flex-col">
                {index === 0 && note?.(match.match.id) && (
                  <span className="mb-1 self-start border-b border-primary px-0.5 text-xs font-semibold text-primary">
                    {note(match.match.id)}
                  </span>
                )}
                <BracketMatch match={match} onClick={onMatchClick} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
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
