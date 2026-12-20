"use client";

import { useMemo } from "react";
import { sortPlayers } from "@/utils/matchUtils";
import { calculateAverageTTR } from "@/utils/tournament";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import PlayerComponent from "./Player";
import { GroupType, Match, MatchSet, Player } from "@/types/server";

interface GroupProps {
  players: Player[];
  group: GroupType;
  matches: {
    match: Match;
    player1: Player;
    player2: Player;
    group: GroupType;
    sets: MatchSet[];
  }[];
}

export const TournamentGroup = ({ players, group, matches }: GroupProps) => {
  const averageTTR = useMemo(() => {
    return calculateAverageTTR(players);
  }, [players]);

  const sortedPlayers = sortPlayers(players, matches);

  return (
    <Card className="mx-auto w-full max-w-4xl">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-2xl font-bold">{group.name}</CardTitle>
        <Badge variant="secondary" className="text-sm">
          Ø TTR: {averageTTR}
        </Badge>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader className="border-b-2 border-solid border-sky-500">
            <TableRow>
              <TableHead className="w-[50px]">POS</TableHead>
              <TableHead>NAME</TableHead>
              <TableHead className="hidden md:table-cell">VEREIN</TableHead>
              <TableHead className="text-right">SPIELE</TableHead>
              <TableHead className="text-right">SÄTZE</TableHead>
              <TableHead className="text-right">PUNKTE</TableHead>
              <TableHead className="text-right">TTR</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedPlayers.length > 0 ? (
              sortedPlayers.map((player, index) => (
                <PlayerComponent
                  key={player.id}
                  player={player}
                  index={index}
                  group={group}
                  matches={matches.filter((match) => match.player1.id === player.id || match.player2.id === player.id)}
                />
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={7} className="text-center">
                  Keine Spieler in der Gruppe
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
};
export default TournamentGroup;
