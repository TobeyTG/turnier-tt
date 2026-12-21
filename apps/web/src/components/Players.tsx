"use client";

import { getAllPlayersFromDivision } from "@/backend/server";
import { useQuery } from "@tanstack/react-query";
import { Empty, Loading } from "@/components/Page";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function Players({ division_id }: { division_id: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["divisions", `${division_id}/players`],
    queryFn: () => getAllPlayersFromDivision(division_id),
  });

  if (isLoading) return <Loading />;
  if (!data?.length) return <Empty title="Noch keine Teilnehmer" />;

  const players = data.toSorted((a, b) => b.player.ttr - a.player.ttr);
  return (
    <>
      <p className="mb-2 text-sm text-muted-foreground">{players.length} Teilnehmer, nach TTR sortiert</p>
      <Table className="tabular-nums">
        <TableHeader>
          <TableRow className="text-muted-foreground">
            <TableHead className="w-10 font-normal text-muted-foreground">#</TableHead>
            <TableHead className="font-normal text-muted-foreground">Spieler</TableHead>
            <TableHead className="hidden font-normal text-muted-foreground sm:table-cell">Verein</TableHead>
            <TableHead className="text-right font-normal text-muted-foreground">TTR</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {players.map(({ player }, index) => (
            <TableRow key={player.id}>
              <TableCell className="text-muted-foreground">{index + 1}</TableCell>
              <TableCell className="font-medium">
                {player.first_name} {player.last_name}
                <div className="text-xs font-normal text-muted-foreground sm:hidden">{player.club}</div>
              </TableCell>
              <TableCell className="hidden text-muted-foreground sm:table-cell">{player.club}</TableCell>
              <TableCell className="text-right">{player.ttr}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  );
}
