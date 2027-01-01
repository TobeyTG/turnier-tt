import {
  calcuateWinLossRatioGame,
  calcuateWinLossRatioScore,
  calcuateWinLossRatioSet,
  setNotation,
  sortPlayers,
  teamPoints,
} from "@/utils/matchUtils";
import { clubs, fullName, groupLabel, lastName, totalTtr } from "@/utils/format";
import { cn } from "@/lib/utils";
import type { GroupType, Match, MatchSet, Player, TeamGame } from "@/types/server";
import TeamGames from "./TeamGames";

interface GroupProps {
  players: Player[];
  group: GroupType;
  /** How many go on to the KO. */
  qualifying: number;
  matches: {
    match: Match;
    player1: Player | undefined;
    player2: Player | undefined;
    sets: MatchSet[];
    games: TeamGame[];
  }[];
}

export default function Group({ players, group, qualifying, matches }: GroupProps) {
  const standings = sortPlayers(players, matches);
  // Each "set" of a team match is one game, with the sets won in it.
  const team = !!standings[0] && !standings[0].first_name;
  const played = matches.filter((m) => m.match.done).length;

  return (
    <section>
      <header className="flex items-baseline justify-between gap-3 border-b pb-1.5">
        <h2 className="font-heading text-lg font-semibold">{groupLabel(group.name)}</h2>
        <span className="text-xs text-muted-foreground tabular-nums">
          {players.length > 0 && (
            <>Ø TTR {Math.round(players.reduce((sum, player) => sum + totalTtr(player), 0) / players.length)} · </>
          )}
          {played}/{matches.length} Spiele
        </span>
      </header>
      {standings.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Noch keine Spieler</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-72 table-fixed text-sm tabular-nums">
            <colgroup>
              <col className="w-7" />
              <col />
              <col className="w-12" />
              <col className="w-12" />
              <col className="w-16" />
            </colgroup>
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th className="py-1 text-left font-normal">#</th>
                <th className="py-1 text-left font-normal">{team ? "Mannschaft" : "Spieler"}</th>
                <th className="py-1 text-right font-normal">{team ? "Pkt." : "Sp."}</th>
                <th className="py-1 text-right font-normal">{team ? "Spiele" : "Sätze"}</th>
                <th className="py-1 text-right font-normal">{team ? "Sätze" : "Bälle"}</th>
              </tr>
            </thead>
            <tbody>
              {standings.map((player, index) => {
                const own = matches.filter((m) => m.player1?.id === player.id || m.player2?.id === player.id);
                const games = (team ? teamPoints : calcuateWinLossRatioGame)(own, player.id);
                const sets = calcuateWinLossRatioSet(own, player.id);
                const balls = calcuateWinLossRatioScore(own, player.id);
                return (
                  <tr
                    key={player.id}
                    className={cn(
                      "border-t first:border-t-0",
                      qualifying > 0 && index === qualifying && "border-dashed border-t-foreground/40",
                    )}
                  >
                    <td className={cn("py-1.5", index < qualifying ? "font-semibold" : "text-muted-foreground")}>
                      {index + 1}
                    </td>
                    <td className="py-1.5">
                      <div className="font-medium wrap-break-word">{fullName(player)}</div>
                      <div className="flex text-xs text-muted-foreground">
                        {clubs(player) && <span className="truncate">{clubs(player)}</span>}
                        <span className="shrink-0 whitespace-pre">
                          {clubs(player) && " · "}
                          {totalTtr(player)}
                        </span>
                      </div>
                    </td>
                    <td className="py-1.5 text-right font-medium">
                      {games[0]}:{games[1]}
                    </td>
                    <td className="py-1.5 text-right">
                      {sets[0]}:{sets[1]}
                    </td>
                    <td className="py-1.5 text-right text-muted-foreground">
                      {balls[0]}:{balls[1]}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {matches.length > 0 && <MatchList matches={matches} />}
    </section>
  );
}

function MatchList({ matches }: { matches: GroupProps["matches"] }) {
  const ordered = matches.toSorted((a, b) => (a.match.round ?? 0) - (b.match.round ?? 0));
  const players = new Map(matches.flatMap((m) => [m.player1, m.player2]).map((p) => [p?.id, p]));
  const shortName = (player?: Player) => {
    if (!player) return "offen";
    const shared = [...players.values()].some((p) => p?.id !== player.id && p && lastName(p) === lastName(player));
    return shared ? fullName(player) : lastName(player);
  };
  return (
    <details className="group mt-2 text-sm">
      <summary className="flex cursor-pointer list-none items-center gap-1 py-2.5 text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-4 fill-none stroke-current stroke-2 transition-transform group-open:rotate-180"
        >
          <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Spiele
      </summary>
      <ul className="tabular-nums">
        {ordered.map(({ match, player1, player2, sets, games }) => {
          const won = sets.filter((x) => x.player1_score > x.player2_score).length;
          return (
            <li key={match.id} className="border-b py-1 last:border-0">
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 wrap-break-word">
                  <span className={match.winner === player1?.id ? "font-medium" : undefined}>{shortName(player1)}</span>
                  {" – "}
                  <span className={match.winner === player2?.id ? "font-medium" : undefined}>{shortName(player2)}</span>
                </span>
                {match.done ? (
                  <span className="shrink-0 text-right">
                    <span className="font-medium">
                      {won}:{sets.length - won}
                    </span>{" "}
                    <span className="text-xs text-muted-foreground">
                      {match.walkover ? "kampflos" : games.length ? "" : `(${setNotation(sets)})`}
                    </span>
                  </span>
                ) : (
                  <span
                    className={cn(
                      "shrink-0 text-xs",
                      match.table_name ? "font-medium text-primary" : "text-muted-foreground",
                    )}
                  >
                    {match.table_name ? `läuft an Tisch ${match.table_name}` : "offen"}
                  </span>
                )}
              </div>
              <TeamGames games={games} />
            </li>
          );
        })}
      </ul>
    </details>
  );
}
