"use client";

import { getDivision, getAllPlayersFromDivision } from "@/backend/server";
import { useQuery } from "@tanstack/react-query";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface PlayersProps {
  division_id: string;
}

export default function Players({ division_id }: PlayersProps) {
  const divisionQuery = useQuery({
    queryKey: ["divisions", division_id],
    queryFn: () => getDivision(division_id),
  });

  const playersQuery = useQuery({
    queryKey: ["divisions", `${division_id}/players`],
    queryFn: () => {
      if (divisionQuery.data?.id !== undefined) {
        return getAllPlayersFromDivision(divisionQuery.data.id);
      }
      return [];
    },
  });

  if (!playersQuery.data) {
    return (
      <div className="grid min-h-screen place-items-center p-8">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center space-x-4">
              <div className="border-primary h-12 w-12 animate-spin rounded-full border-4 border-t-transparent"></div>
              <h2 className="text-2xl font-semibold">Loading...</h2>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const sortedPlayers = playersQuery.data.toSorted((a, b) => b.player.ttr - a.player.ttr);

  return (
    <Card className="mx-auto mt-8 w-full max-w-4xl">
      <CardHeader>
        <CardTitle className="text-center text-2xl font-bold">Teilnehmende Spieler</CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16">Position</TableHead>
              <TableHead>Vorname</TableHead>
              <TableHead>Nachname</TableHead>
              <TableHead className="hidden md:table-cell">Verein</TableHead>
              <TableHead className="text-right">TTR</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedPlayers.map((player, index) => (
              <TableRow key={index} className="hover:bg-muted/50">
                <TableCell className="font-medium">{index + 1}</TableCell>
                <TableCell>{player.player.first_name}</TableCell>
                <TableCell>{player.player.last_name}</TableCell>
                <TableCell className="hidden max-w-[200px] truncate md:table-cell">{player.player.club}</TableCell>
                <TableCell className="text-right">{player.player.ttr}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
