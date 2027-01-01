"use client";

import { getAllPlayersFromDivision } from "@/backend/server";
import { useQuery } from "@tanstack/react-query";
import { Empty, Loading } from "@/components/Page";
import { clubs, fullName, totalTtr } from "@/utils/format";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function Players({ division_id }: { division_id: string }) {
  const { data, isPending } = useQuery({
    queryKey: ["divisions", `${division_id}/players`],
    queryFn: () => getAllPlayersFromDivision(division_id),
  });

  if (isPending) return <Loading />;
  if (!data?.length) return <Empty title="Noch keine Teilnehmer" />;

  const players = data.toSorted((a, b) => totalTtr(b) - totalTtr(a));
  return (
    <>
      <p className="mb-2 text-sm text-muted-foreground">{players.length} Teilnehmer, nach TTR sortiert</p>
      <Table className="tabular-nums [&_:is(td,th):first-child]:pl-0 [&_:is(td,th):last-child]:pr-0">
        <TableHeader>
          <TableRow className="text-muted-foreground">
            <TableHead className="w-10 font-normal text-muted-foreground">#</TableHead>
            <TableHead className="font-normal text-muted-foreground">
              {players[0].first_name ? "Spieler" : "Mannschaft"}
            </TableHead>
            <TableHead className="hidden font-normal text-muted-foreground sm:table-cell">Verein</TableHead>
            <TableHead className="text-right font-normal text-muted-foreground">TTR</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {players.map((player, index) => (
            <TableRow key={player.id}>
              <TableCell className="text-muted-foreground">{index + 1}</TableCell>
              <TableCell className="font-medium wrap-break-word whitespace-normal">
                {fullName(player)}
                <div className="text-xs font-normal text-muted-foreground sm:hidden">{clubs(player)}</div>
              </TableCell>
              <TableCell className="hidden text-muted-foreground sm:table-cell">{clubs(player)}</TableCell>
              <TableCell className="text-right">{totalTtr(player)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  );
}
