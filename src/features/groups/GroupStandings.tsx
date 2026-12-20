import { useDroppable } from "@dnd-kit/core";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { MoreHorizontal } from "lucide-react";
import { commands } from "@/bindings";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { standingsQuery } from "@/queries";
import type { Group } from "@/types/db";
import { cn } from "@/utils/cn";
import { groupLetter } from "@/utils/format";
import { DraggablePlayer } from "./DraggablePlayer";

interface GroupStandingsProps {
  group: Group;
  qualifying?: number;
  editable?: boolean;
}

/** A group with its live standings; when editable it takes dropped players and can remove them. */
export function GroupStandings({ group, qualifying = 0, editable = false }: GroupStandingsProps) {
  const { data: standings } = useSuspenseQuery(standingsQuery(group.id));
  const { setNodeRef, isOver } = useDroppable({ id: `group-${group.id}`, disabled: !editable });
  const remove = useMutation({ mutationFn: (playerId: number) => commands.removePlayerFromGroup(group.id, playerId) });
  const letter = groupLetter(group.name);
  const averageTtr = standings.length
    ? Math.round(standings.reduce((sum, { player }) => sum + player.ttr, 0) / standings.length)
    : 0;
  const advancing = Math.min(qualifying, standings.length);

  return (
    <section
      ref={setNodeRef}
      data-testid={`group-${group.name}`}
      className={cn("-m-3 rounded-2xl p-3 transition-colors", isOver && "bg-primary/5 ring-2 ring-primary/40")}
    >
      <header className="flex items-end gap-4 border-b-2 border-foreground pb-3">
        <span className="font-heading text-5xl leading-none font-bold text-primary">{letter}</span>
        <div className="min-w-0">
          <h3 className="font-heading text-xl font-semibold">Gruppe {letter}</h3>
          <p className="text-sm text-muted-foreground">
            {standings.length} Spieler · Ø TTR {averageTtr}
            {advancing > 0 && ` · ${advancing === 1 ? "Platz 1 kommt" : `Plätze 1–${advancing} kommen`} weiter`}
          </p>
        </div>
      </header>
      {standings.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">Spieler hierher ziehen</p>
      ) : (
        <table className="w-full table-fixed">
          <colgroup>
            <col className="w-12" />
            <col />
            <col className="w-20" />
            <col className="w-20" />
            <col className="w-24" />
            {editable && <col className="w-10" />}
          </colgroup>
          <thead>
            <tr className="text-xs tracking-wide text-muted-foreground uppercase">
              <th className="py-2 text-left font-medium">Pl.</th>
              <th className="py-2 text-left font-medium">Spieler</th>
              <th className="py-2 text-right font-medium">Spiele</th>
              <th className="py-2 text-right font-medium">Sätze</th>
              <th className="py-2 text-right font-medium">Bälle</th>
              {editable && <th />}
            </tr>
          </thead>
          <tbody>
            {standings.map(({ position, player, record }) => {
              const qualifies = position <= qualifying;
              const name = `${player.last_name}, ${player.first_name}`;
              const cell = <PlayerCell name={name} club={player.club} ttr={player.ttr} />;
              return (
                <tr
                  key={player.id}
                  className={cn(
                    "group/row border-b tabular-nums last:border-b-0",
                    position === advancing &&
                      position < standings.length &&
                      "border-b-2 border-dashed border-primary/60",
                  )}
                >
                  <td className="py-3">
                    <span
                      className={cn(
                        "grid size-7 place-items-center rounded-full text-sm font-semibold",
                        qualifies ? "bg-primary text-primary-foreground" : "text-muted-foreground",
                      )}
                    >
                      {position}
                    </span>
                  </td>
                  <td className="py-3">
                    {editable ? <DraggablePlayer playerId={player.id}>{cell}</DraggablePlayer> : cell}
                  </td>
                  <td className="py-3 text-right font-medium">
                    {record.matches_won}:{record.matches_lost}
                  </td>
                  <td className="py-3 text-right">
                    {record.sets_won}:{record.sets_lost}
                  </td>
                  <td className="py-3 text-right text-muted-foreground">
                    {record.balls_won}:{record.balls_lost}
                  </td>
                  {editable && (
                    <td className="py-3 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`${name} Aktionen`}
                              className="opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100 data-[popup-open]:opacity-100"
                            />
                          }
                        >
                          <MoreHorizontal />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem variant="destructive" onClick={() => remove.mutate(player.id)}>
                            Aus Gruppe entfernen
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}

function PlayerCell({ name, club, ttr }: { name: string; club: string | null; ttr: number }) {
  return (
    <div className="min-w-0">
      <div className="truncate text-base font-medium">{name}</div>
      <div className="truncate text-sm text-muted-foreground">
        {club ?? "ohne Verein"} · {ttr}
      </div>
    </div>
  );
}
