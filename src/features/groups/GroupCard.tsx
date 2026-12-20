import { useDroppable } from "@dnd-kit/core";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { MoreHorizontal } from "lucide-react";
import { commands } from "@/bindings";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { standingsQuery } from "@/queries";
import type { Group } from "@/types/db";
import { cn } from "@/utils/cn";
import { DraggablePlayer } from "./DraggablePlayer";

interface GroupCardProps {
  group: Group;
  qualifying?: number;
  editable?: boolean;
}

/** A group with its live standings; when editable it takes dropped players and can remove them. */
export function GroupCard({ group, qualifying = 0, editable = false }: GroupCardProps) {
  const { data: standings } = useSuspenseQuery(standingsQuery(group.id));
  const { setNodeRef, isOver } = useDroppable({ id: `group-${group.id}`, disabled: !editable });
  const remove = useMutation({ mutationFn: (playerId: number) => commands.removePlayerFromGroup(group.id, playerId) });
  const averageTtr = standings.length
    ? Math.round(standings.reduce((sum, { player }) => sum + player.ttr, 0) / standings.length)
    : 0;

  return (
    <Card
      ref={setNodeRef}
      className={cn("transition-shadow", isOver && "ring-2 ring-primary")}
      data-testid={`group-${group.name}`}
    >
      <CardHeader>
        <CardTitle>Gruppe {group.name}</CardTitle>
        <CardDescription>
          {standings.length} Spieler · Ø TTR {averageTtr}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {standings.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">Spieler hierher ziehen</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8">#</TableHead>
                <TableHead>Spieler</TableHead>
                <TableHead className="text-right">Spiele</TableHead>
                <TableHead className="text-right">Sätze</TableHead>
                <TableHead className="text-right">Bälle</TableHead>
                {editable && <TableHead className="w-8" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {standings.map(({ position, player, record }) => (
                <TableRow key={player.id} className={cn(position <= qualifying && "bg-primary/5")}>
                  <TableCell className="tabular-nums">{position}</TableCell>
                  <TableCell>
                    {editable ? (
                      <DraggablePlayer playerId={player.id}>
                        <PlayerCell
                          name={`${player.last_name}, ${player.first_name}`}
                          club={player.club}
                          ttr={player.ttr}
                        />
                      </DraggablePlayer>
                    ) : (
                      <PlayerCell
                        name={`${player.last_name}, ${player.first_name}`}
                        club={player.club}
                        ttr={player.ttr}
                      />
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {record.matches_won}:{record.matches_lost}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {record.sets_won}:{record.sets_lost}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {record.balls_won}:{record.balls_lost}
                  </TableCell>
                  {editable && (
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-xs" aria-label="Aktionen" />}>
                          <MoreHorizontal />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem variant="destructive" onClick={() => remove.mutate(player.id)}>
                            Aus Gruppe entfernen
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

function PlayerCell({ name, club, ttr }: { name: string; club: string | null; ttr: number }) {
  return (
    <div className="min-w-0">
      <div className="truncate font-medium">{name}</div>
      <div className="truncate text-xs text-muted-foreground">
        {club ?? "ohne Verein"} · {ttr}
      </div>
    </div>
  );
}
