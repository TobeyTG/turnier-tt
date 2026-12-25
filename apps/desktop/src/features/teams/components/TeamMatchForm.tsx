import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Pencil, Printer } from "lucide-react";
import {
  commands,
  type Side,
  type TeamGameView_Serialize as TeamGame,
  type TeamMatch_Serialize as TeamMatch,
  type TeamSide_Serialize as TeamSide,
} from "@/bindings";
import { MenuButton } from "@/components/ActionMenu";
import { OptionSelect } from "@/components/OptionSelect";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { teamMatchQuery } from "@/queries";
import type { MatchDetails } from "@/types/db";
import { cn } from "@/utils/cn";
import { playerName } from "@/utils/format";
import { stageLabel } from "@/features/matches/lib/status";
import { gamePlayers, slotLabel } from "../lib/labels";

const none = "none";

export function TeamMatchForm({ match, onDone }: { match: MatchDetails; onDone: () => void }) {
  const { data: report } = useQuery(teamMatchQuery(match.match.id));
  const walkover = useMutation({
    mutationFn: (winner: Side) => commands.enterWalkover(match.match.id, winner),
    onSuccess: onDone,
  });
  if (!report) return null;
  const { score } = report;
  const point = Math.floor(report.games.length / 2) + 1;
  const status = score.done
    ? score.winner
      ? `${(score.winner === "player1" ? report.home : report.away).team.last_name} gewinnt`
      : "Unentschieden"
    : report.play_all
      ? "Alle Spiele werden ausgetragen"
      : `Siegpunkt bei ${point}`;

  return (
    <div className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle>Spielbericht</DialogTitle>
        <DialogDescription>
          {match.division?.name} · {stageLabel(match)} · {report.system.label}
        </DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4" aria-label="Spielstand">
        <span className="text-right font-medium">{report.home.team.last_name}</span>
        <span className="text-3xl font-semibold tabular-nums">
          {score.home} : {score.away}
        </span>
        <span className="font-medium">{report.away.team.last_name}</span>
        <span className="col-span-3 text-center text-sm text-muted-foreground">{status}</span>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <LineupEditor report={report} side={1} matchId={match.match.id} />
        <LineupEditor report={report} side={2} matchId={match.match.id} />
      </div>
      <ol className="flex flex-col divide-y rounded-lg border" aria-label="Spiele">
        {report.games.map((game) => (
          <GameRow key={game.number} matchId={match.match.id} game={game} decided={score.done && !game.sets} />
        ))}
      </ol>
      <div className="flex justify-between">
        <MenuButton
          variant="ghost"
          actions={[
            {
              label: `${report.away.team.last_name} nicht angetreten`,
              onSelect: () => walkover.mutate("player1"),
            },
            {
              label: `${report.home.team.last_name} nicht angetreten`,
              onSelect: () => walkover.mutate("player2"),
            },
          ]}
        >
          Kampflos
        </MenuButton>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() =>
              commands.createWindow(`/team-report/${match.match.id}`, `print-team-${match.match.id}`, "Spielbericht")
            }
          >
            <Printer />
            Spielbericht drucken
          </Button>
          <Button onClick={onDone}>{score.done ? "Fertig" : "Schließen"}</Button>
        </div>
      </div>
    </div>
  );
}

function GameRow({ matchId, game, decided }: { matchId: number; game: TeamGame; decided: boolean }) {
  const [input, setInput] = useState(game.sets ?? "");
  const enter = useMutation({ mutationFn: () => commands.enterTeamGame(matchId, game.number, input) });
  const ready = game.home.length > 0 && game.away.length > 0;
  return (
    <li
      className={cn(
        "grid grid-cols-[3rem_5rem_1fr_9rem] items-center gap-3 px-3 py-1.5 text-sm",
        decided && "opacity-50",
      )}
    >
      <span className="text-muted-foreground tabular-nums">{game.number}</span>
      <span className="text-muted-foreground">{slotLabel(game.slot)}</span>
      <span className="flex flex-wrap gap-x-2">
        <span className={cn(game.winner === "player1" && "font-semibold")}>{gamePlayers(game.home)}</span>
        <span className="text-muted-foreground">–</span>
        <span className={cn(game.winner === "player2" && "font-semibold")}>{gamePlayers(game.away)}</span>
      </span>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (input.trim() && input !== game.sets) enter.mutate();
        }}
      >
        <Input
          aria-label={`Ergebnis Spiel ${game.number}`}
          placeholder={game.forfeit ? "kampflos" : ready ? "z. B. 7 -9 5 8" : "Aufstellung fehlt"}
          disabled={!ready || decided || enter.isPending}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onBlur={(e) => e.currentTarget.form?.requestSubmit()}
          className="h-8 tabular-nums"
        />
      </form>
    </li>
  );
}

function LineupEditor({ report, side, matchId }: { report: TeamMatch; side: 1 | 2; matchId: number }) {
  const team: TeamSide = side === 1 ? report.home : report.away;
  const { system } = report;
  const places = system.key === "braunschweiger" ? 4 : system.players;
  const given = team.singles.length > 0;
  const [editing, setEditing] = useState(!given);
  const members = team.members;
  const [singles, setSingles] = useState<string[]>(() =>
    Array.from({ length: places }, (_, i) => String(team.singles[i] ?? members[i]?.id ?? none)),
  );
  const [doubles, setDoubles] = useState<[string, string][]>(() =>
    Array.from({ length: system.doubles }, (_, i) => {
      const pair = team.doubles[i];
      if (pair) return [String(pair[0]), String(pair[1])];
      const a = members[i * 2];
      const b = members[i * 2 + 1];
      return [String(a?.id ?? none), String(b?.id ?? none)];
    }),
  );
  const save = useMutation({
    mutationFn: () =>
      commands.setTeamLineup(matchId, side, {
        singles: singles.filter((id) => id !== none).map(Number),
        doubles: doubles.filter(([a, b]) => a !== none && b !== none).map(([a, b]) => [Number(a), Number(b)]),
      }),
    onSuccess: () => setEditing(false),
  });
  const options = { [none]: "–", ...Object.fromEntries(members.map((p) => [String(p.id), playerName(p)])) };
  const letter = side === 1 ? "A" : "B";
  const nameOf = (id: number) => playerName(members.find((p) => p.id === id) ?? { first_name: "", last_name: "?" });

  return (
    <section aria-label={`Aufstellung ${team.team.last_name}`} className="flex flex-col gap-2 rounded-lg border p-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium">{team.team.last_name}</h3>
        {!editing && (
          <Button variant="ghost" size="xs" onClick={() => setEditing(true)}>
            <Pencil />
            Aufstellung
          </Button>
        )}
      </div>
      {editing ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          {singles.map((id, index) => (
            <div key={index} className="grid grid-cols-[2rem_1fr] items-center gap-2 text-sm">
              <span className="text-muted-foreground">
                {letter}
                {index + 1}
              </span>
              <OptionSelect
                options={options}
                value={id}
                aria-label={`${team.team.last_name} ${letter}${index + 1}`}
                onValueChange={(value) => setSingles((list) => list.map((v, i) => (i === index ? value : v)))}
              />
            </div>
          ))}
          {doubles.map((pair, index) => (
            <div key={index} className="grid grid-cols-[2rem_1fr_1fr] items-center gap-2 text-sm">
              <span className="text-muted-foreground">D{index + 1}</span>
              {pair.map((id, half) => (
                <OptionSelect
                  key={half}
                  options={options}
                  value={id}
                  aria-label={`${team.team.last_name} Doppel ${index + 1} Spieler ${half + 1}`}
                  onValueChange={(value) =>
                    setDoubles((list) =>
                      list.map((p, i) => (i === index ? (half === 0 ? [value, p[1]] : [p[0], value]) : p)),
                    )
                  }
                />
              ))}
            </div>
          ))}
          <Button type="submit" size="sm" disabled={save.isPending} className="self-start">
            Aufstellung speichern
          </Button>
        </form>
      ) : (
        <div className="flex flex-col gap-0.5 text-sm">
          {team.singles.map((id, index) => (
            <span key={id}>
              <span className="mr-2 text-muted-foreground">
                {letter}
                {index + 1}
              </span>
              {nameOf(id)}
            </span>
          ))}
          {team.doubles.map(([a, b], index) => (
            <span key={index}>
              <span className="mr-2 text-muted-foreground">D{index + 1}</span>
              {nameOf(a)} / {nameOf(b)}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
