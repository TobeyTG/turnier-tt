import { useSuspenseQuery } from "@tanstack/react-query";
import { setDetails, setScore } from "@/features/matches/lib/status";
import { seenBy } from "@/features/matches/lib/perspective";
import { divisionMatchesQuery, divisionQuery, standingsQuery } from "@/queries";
import type { Group, MatchDetails } from "@/types/db";
import { cn } from "@/utils/cn";
import { groupLabel, playerName } from "@/utils/format";
import { type GroupSize, groupSizes } from "../lib/sizes";

/** Who played whom and how: each row reads from the side of its player. */
export function GroupMatrix({ group, qualifying, size }: { group: Group; qualifying: number; size: GroupSize }) {
  const { data: standings } = useSuspenseQuery(standingsQuery(group.id));
  const { data: division } = useSuspenseQuery(divisionQuery(group.division_id));
  const { data: matches } = useSuspenseQuery({
    ...divisionMatchesQuery(group.division_id),
    select: (all) => all.filter((m) => m.match.group_id === group.id),
  });
  const between = (a: number, b: number) =>
    matches.find((m) => (m.player1?.id === a && m.player2?.id === b) || (m.player1?.id === b && m.player2?.id === a));
  const s = groupSizes[size];

  return (
    <section aria-label={`Kreuztabelle ${groupLabel(group.name)}`} className="min-w-0">
      <h3 className={cn("border-b pb-1.5 font-heading font-semibold", s.title)}>{groupLabel(group.name)}</h3>
      {standings.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Noch keine Spieler</p>
      ) : (
        <div className="overflow-x-auto">
          <table className={cn("w-full tabular-nums", s.numbers)}>
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th className="w-7 py-1 text-left font-normal">#</th>
                <th className="py-1 text-left font-normal">{division.team_system ? "Mannschaft" : "Spieler"}</th>
                {standings.map(({ position, player, partner }) => (
                  <th
                    key={player.id}
                    title={playerName(player, partner)}
                    className="w-[4em] min-w-[4em] py-1 text-center font-normal"
                  >
                    {position}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {standings.map(({ position, player, partner }) => (
                <tr key={player.id} className="border-t">
                  <td className={cn(s.row, position <= qualifying ? "font-semibold" : "text-muted-foreground")}>
                    {position}
                  </td>
                  <td
                    title={playerName(player, partner)}
                    className={cn("max-w-0 min-w-32 truncate pr-2 font-medium", s.row, s.name)}
                  >
                    {playerName(player, partner)}
                  </td>
                  {standings.map((opponent) =>
                    opponent.player.id === player.id ? (
                      <td key={opponent.player.id} aria-label="dieselbe Person" className="border-l bg-muted" />
                    ) : (
                      <ResultCell
                        key={opponent.player.id}
                        match={between(player.id, opponent.player.id)}
                        playerId={player.id}
                        opponent={playerName(opponent.player, opponent.partner)}
                        className={s.row}
                      />
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function ResultCell({
  match,
  playerId,
  opponent,
  className,
}: {
  match: MatchDetails | undefined;
  playerId: number;
  opponent: string;
  className: string;
}) {
  const cell = cn("border-l text-center", className);
  if (!match) return <td className={cell} />;
  if (!match.match.done) {
    const table = match.match.table_name;
    return (
      <td className={cn(cell, "text-xs whitespace-nowrap text-muted-foreground")}>
        {table ? `Tisch ${table}` : "offen"}
      </td>
    );
  }
  const mine = seenBy(match, playerId);
  return (
    <td
      title={`gegen ${opponent}: ${setDetails(mine)}`}
      className={cn(cell, match.match.winner === playerId ? "font-semibold text-primary" : "text-muted-foreground")}
    >
      {setScore(mine).replace(" w.o.", "")}
      {match.match.walkover && <span className="block text-[0.7em] leading-none">w.o.</span>}
    </td>
  );
}
