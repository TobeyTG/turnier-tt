import {
  calcuateWinLossRatioGame,
  calcuateWinLossRatioScore,
  calcuateWinLossRatioSet,
  sortPlayers,
} from "@/utils/matchUtils";
import { calculateAverageTTR } from "@/utils/tournament";
import type { GroupType, Match, MatchSet, Player } from "@/types/server";

interface GroupProps {
  players: Player[];
  group: GroupType;
  matches: { match: Match; player1: Player; player2: Player; group: GroupType; sets: MatchSet[] }[];
}

/** One group's table, laid out like the group tables in the desktop app. */
export default function Group({ players, group, matches }: GroupProps) {
  const standings = sortPlayers(players, matches);
  const played = matches.filter((m) => m.match.done).length;

  return (
    <section>
      <header className="flex items-baseline justify-between gap-3 border-b pb-1.5">
        <h2 className="font-heading text-lg font-semibold">{group.name}</h2>
        <span className="text-xs text-muted-foreground tabular-nums">
          {players.length > 0 && <>Ø TTR {calculateAverageTTR(players)} · </>}
          {played}/{matches.length} Spiele
        </span>
      </header>
      {standings.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Noch keine Spieler</p>
      ) : (
        <table className="w-full table-fixed text-sm tabular-nums">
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
              <th className="py-1 text-left font-normal">Spieler</th>
              <th className="py-1 text-right font-normal">Sp.</th>
              <th className="py-1 text-right font-normal">Sätze</th>
              <th className="py-1 text-right font-normal">Bälle</th>
            </tr>
          </thead>
          <tbody>
            {standings.map((player, index) => {
              const own = matches.filter((m) => m.player1.id === player.id || m.player2.id === player.id);
              const games = calcuateWinLossRatioGame(own, player.id);
              const sets = calcuateWinLossRatioSet(own, player.id);
              const balls = calcuateWinLossRatioScore(own, player.id);
              return (
                <tr key={player.id} className="border-b last:border-0">
                  <td className="py-1.5 font-semibold">{index + 1}</td>
                  <td className="py-1.5">
                    <div className="truncate font-medium">
                      {player.first_name} {player.last_name}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {[player.club, player.ttr].filter(Boolean).join(" · ")}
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
      )}
    </section>
  );
}
