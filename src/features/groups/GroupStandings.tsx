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
import { groupLabel } from "@/utils/format";
import { DraggablePlayer } from "./DraggablePlayer";
import { type GroupSize, groupSizes } from "./sizes";

interface GroupStandingsProps {
  group: Group;
  qualifying?: number;
  editable?: boolean;
  size?: GroupSize;
}

/** A group with its live standings; when editable it takes dropped players and can remove them. */
export function GroupStandings({ group, qualifying = 0, editable = false, size = "m" }: GroupStandingsProps) {
  const { data: standings } = useSuspenseQuery(standingsQuery(group.id));
  const { setNodeRef, isOver } = useDroppable({ id: `group-${group.id}`, disabled: !editable });
  const remove = useMutation({ mutationFn: (playerId: number) => commands.removePlayerFromGroup(group.id, playerId) });
  const s = groupSizes[size];
  const averageTtr = standings.length
    ? Math.round(standings.reduce((sum, { player }) => sum + player.ttr, 0) / standings.length)
    : 0;
  const advancing = Math.min(qualifying, standings.length);

  return (
    <section
      ref={setNodeRef}
      data-testid={`group-${group.name}`}
      className={cn("-m-2 rounded-lg p-2 transition-colors", isOver && "bg-muted ring-1 ring-foreground/20")}
    >
      <header className="flex items-baseline justify-between gap-3 border-b pb-1.5">
        <h3 className={cn("font-heading font-semibold", s.title)}>{groupLabel(group.name)}</h3>
        <span className="text-xs text-muted-foreground tabular-nums">
          {standings.length} Spieler · Ø {averageTtr}
        </span>
      </header>
      {standings.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Spieler hierher ziehen</p>
      ) : (
        <table className={cn("w-full table-fixed tabular-nums", s.numbers)}>
          <colgroup>
            <col className="w-7" />
            <col />
            <col className="w-12" />
            <col className="w-12" />
            <col className="w-16" />
            {editable && <col className="w-8" />}
          </colgroup>
          <thead className="text-xs text-muted-foreground">
            <tr>
              <th className="py-1 text-left font-normal">#</th>
              <th className="py-1 text-left font-normal">Spieler</th>
              <th className="py-1 text-right font-normal">Sp.</th>
              <th className="py-1 text-right font-normal">Sätze</th>
              <th className="py-1 text-right font-normal">Bälle</th>
              {editable && <th />}
            </tr>
          </thead>
          <tbody>
            {standings.map(({ position, player, record }) => {
              const name = `${player.last_name}, ${player.first_name}`;
              const cell = (
                <div className="min-w-0">
                  <div className={cn("truncate font-medium", s.name)}>{name}</div>
                  <div className={cn("truncate text-muted-foreground", s.meta)}>
                    {player.club ?? "ohne Verein"} · {player.ttr}
                  </div>
                </div>
              );
              return (
                <tr
                  key={player.id}
                  className={cn(
                    "group/row border-t first:border-t-0",
                    advancing > 0 && position === advancing + 1 && "border-t border-dashed border-t-foreground/40",
                  )}
                >
                  <td className={cn(s.row, position <= qualifying ? "font-semibold" : "text-muted-foreground")}>
                    {position}
                  </td>
                  <td className={s.row}>
                    {editable ? (
                      <DraggablePlayer playerId={player.id} label={name}>
                        {cell}
                      </DraggablePlayer>
                    ) : (
                      cell
                    )}
                  </td>
                  <td className={cn(s.row, "text-right font-medium")}>
                    {record.matches_won}:{record.matches_lost}
                  </td>
                  <td className={cn(s.row, "text-right")}>
                    {record.sets_won}:{record.sets_lost}
                  </td>
                  <td className={cn(s.row, "text-right text-muted-foreground")}>
                    {record.balls_won}:{record.balls_lost}
                  </td>
                  {editable && (
                    <td className={cn(s.row, "text-right")}>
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
