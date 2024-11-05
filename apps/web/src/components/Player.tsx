import { playerTable, groupTable, matchTable, matchSetTable } from "@/db/schema";
import { calcuateWinLossRatioGame, calcuateWinLossRatioScore, calcuateWinLossRatioSet } from "@/utils/matchUtils";
import { InferSelectModel } from "drizzle-orm";
import { useMemo } from "react";
import { TableRow, TableCell } from "./ui/table";

type Player = InferSelectModel<typeof playerTable>;
type GroupType = InferSelectModel<typeof groupTable>;
type Match = InferSelectModel<typeof matchTable>;
type MatchSet = InferSelectModel<typeof matchSetTable>;

interface PlayerProps {
  player: Player;
  group: GroupType;
  index: number;
  matches: {
    match: Match;
    player1: Player;
    player2: Player;
    group: GroupType;
    sets: MatchSet[];
  }[];
}

export default function PlayerComponent({ player, index, matches }: PlayerProps) {
  const winLossGame = useMemo(() => calcuateWinLossRatioGame(matches, player.id), [matches, player.id]);
  const winLossSet = useMemo(() => calcuateWinLossRatioSet(matches, player.id), [matches, player.id]);
  const winLossScore = useMemo(() => calcuateWinLossRatioScore(matches, player.id), [matches, player.id]);

  return (
    <TableRow className={index % 2 === 0 ? "bg-sky-50" : "bg-white"}>
      <TableCell className="font-medium">{index + 1}</TableCell>
      <TableCell>
        {player.last_name}, {player.first_name}
      </TableCell>
      <TableCell className="hidden md:table-cell">{player.club}</TableCell>
      <TableCell className="text-right">
        {winLossGame[0]} : {winLossGame[1]}
      </TableCell>
      <TableCell className="text-right">
        {winLossSet[0]} : {winLossSet[1]}
      </TableCell>
      <TableCell className="text-right">
        {winLossScore[0]} : {winLossScore[1]}
      </TableCell>
      <TableCell className="text-right">{player.ttr}</TableCell>
    </TableRow>
  );
}
