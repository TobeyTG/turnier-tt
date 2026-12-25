import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import type { TeamSide_Serialize as TeamSide } from "@/bindings";
import { Button } from "@/components/ui/button";
import { stageLabel } from "@/features/matches/lib/status";
import { gamePlayers, slotLabel } from "@/features/teams/lib/labels";
import { matchQuery, teamMatchQuery, tournamentQuery } from "@/queries";
import { playerName } from "@/utils/format";

/** The paper Spielbericht of a team match: lineups, every game with its set boxes, signatures. */
export const Route = createFileRoute("/team-report/$matchId")({
  params: { parse: ({ matchId }) => ({ matchId: Number(matchId) }) },
  component: TeamReport,
});

function TeamReport() {
  const { matchId } = Route.useParams();
  const { data: match } = useSuspenseQuery(matchQuery(matchId));
  const { data: report } = useSuspenseQuery(teamMatchQuery(matchId));
  const { data: tournament } = useSuspenseQuery(tournamentQuery);
  const sets = Math.max(...report.games.map((g) => g.sets?.split(" ").length ?? 0), 5);

  return (
    <div className="p-8 print:p-0">
      <div className="mb-6 flex justify-end print:hidden">
        <Button onClick={() => window.print()}>
          <Printer />
          Drucken
        </Button>
      </div>
      <article className="mx-auto flex w-[190mm] flex-col gap-5 text-[10pt] text-black">
        <header className="flex items-end justify-between border-b-2 border-black pb-2">
          <div>
            <h1 className="text-[16pt] font-bold">Spielbericht</h1>
            <p>{[tournament.name, match.division?.name, stageLabel(match)].filter(Boolean).join(" · ")}</p>
          </div>
          <p className="text-right">{report.system.label}</p>
        </header>
        <div className="grid grid-cols-2 gap-6">
          <Lineup
            side={report.home}
            letter="A"
            title="Heim"
            places={report.system.players}
            doubles={report.system.doubles}
          />
          <Lineup
            side={report.away}
            letter="B"
            title="Gast"
            places={report.system.players}
            doubles={report.system.doubles}
          />
        </div>
        <table className="w-full border-collapse">
          <thead>
            <tr className="[&>th]:border [&>th]:border-black [&>th]:px-1 [&>th]:py-1 [&>th]:font-medium">
              <th className="w-8">Nr.</th>
              <th className="w-16">Spiel</th>
              <th>Heim</th>
              <th>Gast</th>
              {Array.from({ length: sets }, (_, i) => (
                <th key={i} className="w-11">
                  {i + 1}.
                </th>
              ))}
              <th className="w-11">Sätze</th>
              <th className="w-11">Spiele</th>
            </tr>
          </thead>
          <tbody>
            {report.games.map((game, index) => {
              const played = game.sets?.split(" ") ?? [];
              const won = played.filter((s) => {
                const [a, b] = s.split(":").map(Number);
                return a > b;
              }).length;
              const upTo = report.games.slice(0, index + 1);
              const tally = game.winner
                ? `${upTo.filter((g) => g.winner === "player1").length}:${upTo.filter((g) => g.winner === "player2").length}`
                : "";
              return (
                <tr key={game.number} className="h-8 [&>td]:border [&>td]:border-black [&>td]:px-1">
                  <td className="text-center">{game.number}</td>
                  <td className="text-center">{slotLabel(game.slot)}</td>
                  <td>{gamePlayers(game.home)}</td>
                  <td>{gamePlayers(game.away)}</td>
                  {Array.from({ length: sets }, (_, i) => (
                    <td key={i} className="text-center tabular-nums">
                      {played[i] ?? ""}
                    </td>
                  ))}
                  <td className="text-center tabular-nums">
                    {game.sets ? `${won}:${played.length - won}` : game.forfeit ? "kampfl." : ""}
                  </td>
                  <td className="text-center tabular-nums">{tally}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="text-[12pt] font-semibold">
          Endstand: {report.score.done ? `${report.score.home} : ${report.score.away}` : "____ : ____"}
        </p>
        <div className="mt-8 grid grid-cols-3 gap-6 text-center">
          {["Mannschaftsführer Heim", "Mannschaftsführer Gast", "Turnierleitung"].map((role) => (
            <div key={role} className="border-t border-black pt-1">
              {role}
            </div>
          ))}
        </div>
      </article>
    </div>
  );
}

function Lineup({
  side,
  letter,
  title,
  places,
  doubles,
}: {
  side: TeamSide;
  letter: string;
  title: string;
  places: number;
  doubles: number;
}) {
  const name = (id?: number) => {
    const player = side.members.find((p) => p.id === id);
    return player ? playerName(player) : "";
  };
  return (
    <section className="flex flex-col gap-1">
      <h2 className="font-semibold">
        {title}: {side.team.last_name}
      </h2>
      {Array.from({ length: Math.max(places, side.singles.length) }, (_, i) => (
        <div key={i} className="flex gap-2 border-b border-black/40 py-0.5">
          <span className="w-7">
            {letter}
            {i + 1}
          </span>
          <span>{name(side.singles[i])}</span>
        </div>
      ))}
      {Array.from({ length: doubles }, (_, i) => (
        <div key={i} className="flex gap-2 border-b border-black/40 py-0.5">
          <span className="w-7">D{i + 1}</span>
          <span>{side.doubles[i] ? `${name(side.doubles[i][0])} / ${name(side.doubles[i][1])}` : ""}</span>
        </div>
      ))}
    </section>
  );
}
