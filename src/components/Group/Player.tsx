import { Division, Group, Match, MatchSet, Player } from "@/types/db";
import { useState, useMemo } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { removePlayerFromGroup } from "@/backend/group-player";
import { useQueryClient } from "@tanstack/react-query";
import { calcuateWinLossRatioGame, calcuateWinLossRatioScore, calcuateWinLossRatioSet } from "@/utils/matchUtils";

interface PlayerProps {
  player: Player;
  group: Group;
  index: number;
  matches: [Match, Player, Player, Group, Division, MatchSet[]][];
}

export default function PlayerComponent({ player, group, index, matches }: PlayerProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0 });

  const queryClient = useQueryClient();

  const winLossGame = useMemo(() => calcuateWinLossRatioGame(matches, player.id), [matches, player.id]);
  const winLossSet = useMemo(() => calcuateWinLossRatioSet(matches, player.id), [matches, player.id]);
  const winLossScore = useMemo(() => calcuateWinLossRatioScore(matches, player.id), [matches, player.id]);

  const handleRightClick = (event: React.MouseEvent) => {
    event.preventDefault();
    setPosition({ x: event.clientX, y: event.clientY });
    setDropdownOpen(true);
  };

  const handleDropdownChange = (isOpen: boolean) => setDropdownOpen(isOpen);

  const handleDelete = async () => {
    await removePlayerFromGroup(group.id, player.id, group.division_id);
    queryClient.invalidateQueries({ queryKey: ["group-players", group.id] });
    queryClient.invalidateQueries({ queryKey: ["players-list", group.division_id] });
    queryClient.invalidateQueries({ queryKey: ["players-in-group", group.id] });
    queryClient.invalidateQueries({ queryKey: ["players-list-no-group", group.division_id] });
  };

  return (
    <div className="relative" onContextMenu={handleRightClick}>
      <div className="flex gap-2">
        <span className="flex w-12 items-center justify-center">{index + 1}</span>
        <span className="w-48 truncate">
          {player.last_name}, {player.first_name}
        </span>
        <span className="w-48 truncate">{player.club}</span>
        <span className="flex w-14 items-center justify-center">
          {winLossGame[0]} : {winLossGame[1]}
        </span>
        <span className="w-14">
          {winLossSet[0]} : {winLossSet[1]}
        </span>
        <span className="w-14">
          {winLossScore[0]} : {winLossScore[1]}
        </span>
        <span className="w-14">{player.ttr}</span>
      </div>

      <DropdownMenu open={dropdownOpen} onOpenChange={handleDropdownChange}>
        <DropdownMenuTrigger asChild>
          <button className="hidden">Open</button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          className="w-48"
          style={{ top: position.y, left: position.x, zIndex: 1000, position: "absolute" }}
        >
          <DropdownMenuLabel>
            {player.first_name} {player.last_name}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleDelete}>aus Gruppe löschen</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
