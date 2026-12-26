import type { ReactNode } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { GitBranch } from "lucide-react";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { roundLabel } from "@/features/matches/lib/status";
import { koMatchesQuery } from "@/queries";
import { useGroupPlaces } from "../hooks/useGroupPlaces";
import { bracketColumns, bracketRoots, placeOf } from "../lib/columns";
import { linkOf } from "../lib/links";
import type { MatchDetails } from "@/types/db";
import { cn } from "@/utils/cn";
import { playerName } from "@/utils/format";

/** Draws a match of the first round in place of the usual one, to edit it. */
type RenderMatch = (match: MatchDetails) => ReactNode;

interface BracketProps {
  divisionId: number;
  onMatchClick?: (matchId: number) => void;
  renderFirst?: RenderMatch;
}

export function Bracket({ divisionId, onMatchClick, renderFirst }: BracketProps) {
  const { data: matches } = useSuspenseQuery(koMatchesQuery(divisionId));
  const places = useGroupPlaces(divisionId);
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

  if (matches.some((m) => m.match.bracket))
    return <DoubleBracket matches={matches} places={places} onMatchClick={onMatchClick} renderFirst={renderFirst} />;

  const { main, placementFinals } = bracketRoots(matches);

  return (
    <div className="flex flex-col gap-10 overflow-x-auto pb-2">
      <Tree
        root={main}
        matches={matches}
        places={places}
        label={(index, rounds) => roundLabel(index + 1, rounds)}
        onMatchClick={onMatchClick}
        renderFirst={renderFirst}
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
  places,
  onMatchClick,
  renderFirst,
}: {
  matches: MatchDetails[];
  places: GroupPlaces;
  onMatchClick?: (matchId: number) => void;
  renderFirst?: RenderMatch;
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
        places={places}
        label={(index, count) => `Hauptrunde · ${roundLabel(index + 1, count)}`}
        onMatchClick={onMatchClick}
        renderFirst={renderFirst}
      />
      <Rounds
        columns={rounds.map((round) => losers.get(round)!)}
        label={(index) =>
          index === rounds.length - 1 ? "Verliererrunde · Finale" : `Verliererrunde · Runde ${index + 1}`
        }
        onMatchClick={onMatchClick}
      />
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

type GroupPlaces = ReadonlyMap<number, string>;

type TreeProps = {
  places?: GroupPlaces;
  root: MatchDetails;
  matches: MatchDetails[];
  label: (index: number, rounds: number) => string;
  onMatchClick?: (matchId: number) => void;
  renderFirst?: RenderMatch;
};

function Tree({ root, matches, places, label, onMatchClick, renderFirst }: TreeProps) {
  const columns = bracketColumns(matches, root);
  return (
    <Rounds
      columns={columns}
      places={places}
      label={(index) => label(index, columns.length)}
      onMatchClick={onMatchClick}
      renderFirst={renderFirst}
    />
  );
}

interface RoundsProps {
  columns: MatchDetails[][];
  label: (index: number) => string;
  onMatchClick?: (matchId: number) => void;
  /** The page a match of the first round shown comes from. */
  note?: (matchId: number) => number | undefined;
  /** Group places by player id, shown in the first column. */
  places?: GroupPlaces;
  renderFirst?: RenderMatch;
}

export function Rounds({ columns, label, onMatchClick, note, places, renderFirst }: RoundsProps) {
  return (
    <div className="flex min-w-max gap-8">
      {columns.map((column, index) => {
        const link = linkOf(column, columns[index + 1]);
        const joins = index > 0 && linkOf(columns[index - 1], column) === "pairs";
        const notes = index === 0 ? note : undefined;
        return (
          <div key={index} className="flex w-60 flex-col">
            <h3 className="mb-1.5 text-sm font-medium text-muted-foreground">{label(index)}</h3>
            {/* Slots of the same height keep every match level with the middle of the two before it. */}
            <div className="flex flex-1 flex-col">
              {column.map((match, position) => (
                <div
                  key={match.match.id}
                  className={cn(
                    "relative flex flex-1 flex-col justify-center",
                    notes || renderFirst ? "py-3" : "py-1.5",
                  )}
                >
                  {joins && <span aria-hidden className={cn(line, "top-1/2 right-full w-4 border-t")} />}
                  {link && (
                    <span
                      aria-hidden
                      data-testid="bracket-line"
                      className={cn(
                        line,
                        "left-full",
                        link === "straight"
                          ? "top-1/2 w-8 border-t"
                          : position % 2 === 0
                            ? "top-1/2 bottom-0 w-4 rounded-tr-md border-t border-r"
                            : "top-0 bottom-1/2 w-4 rounded-br-md border-r border-b",
                      )}
                    />
                  )}
                  <div className="relative flex flex-col">
                    {notes?.(match.match.id) && (
                      <span className="absolute bottom-full left-0 border-b border-primary px-0.5 text-xs font-semibold text-primary">
                        {notes(match.match.id)}
                      </span>
                    )}
                    {index === 0 && renderFirst ? (
                      renderFirst(match)
                    ) : (
                      <BracketMatch match={match} places={index === 0 ? places : undefined} onClick={onMatchClick} />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

const line = "pointer-events-none absolute border-foreground/30";

function BracketMatch({
  match,
  places,
  onClick,
}: {
  match: MatchDetails;
  places?: GroupPlaces;
  onClick?: (matchId: number) => void;
}) {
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
        const place = player && places?.get(player.id);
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
              {place && <span className="mr-2 text-xs font-normal text-muted-foreground tabular-nums">{place}</span>}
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
