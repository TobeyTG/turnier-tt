import { Group, Player } from "@/types/db";
import { useState } from "react";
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

interface PlayerProps {
  player: Player;
  group: Group;
  index: number;
}

export default function PlayerComponent({ player, group, index }: PlayerProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0 });

  const queryClient = useQueryClient();

  const handleRightClick = (event: React.MouseEvent) => {
    event.preventDefault();
    setPosition({ x: event.clientX, y: event.clientY });
    setDropdownOpen(true);
  };

  const handleDropdownChange = (isOpen: boolean) => {
    setDropdownOpen(isOpen);
  };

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
        <span>{index + 1}</span>
        <span>{player.first_name}</span>
        <span>{player.last_name}</span>
      </div>

      <DropdownMenu open={dropdownOpen} onOpenChange={handleDropdownChange}>
        <DropdownMenuTrigger asChild>
          <button className="hidden">Open</button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          className="w-48"
          style={{
            position: "absolute",
            top: position.y,
            left: position.x,
            zIndex: 1000,
          }}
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
