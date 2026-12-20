import { GroupStanding_Serialize } from "@/bindings";
import { Group } from "@/types/db";
import { useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "../ui/dropdown-menu";
import { removePlayerFromGroup } from "@/backend/group-player";

interface PlayerProps {
  standing: GroupStanding_Serialize;
  group: Group;
}

export default function PlayerComponent({ standing, group }: PlayerProps) {
  const { player, record, position: rank } = standing;
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0 });

  const handleRightClick = (event: React.MouseEvent) => {
    event.preventDefault();
    setPosition({ x: event.clientX, y: event.clientY });
    setDropdownOpen(true);
  };

  const handleDropdownChange = (isOpen: boolean) => setDropdownOpen(isOpen);

  const handleDelete = async () => {
    await removePlayerFromGroup(group.id, player.id, group.division_id);
  };

  return (
    <div className="relative" onContextMenu={handleRightClick}>
      <div className="flex gap-2">
        <span className="flex w-12 items-center justify-center">{rank}</span>
        <span className="w-48 truncate">
          {player.last_name}, {player.first_name}
        </span>
        <span className="w-48 truncate">{player.club}</span>
        <span className="flex w-14 items-center justify-center">
          {record.matches_won} : {record.matches_lost}
        </span>
        <span className="w-14">
          {record.sets_won} : {record.sets_lost}
        </span>
        <span className="w-14">
          {record.balls_won} : {record.balls_lost}
        </span>
        <span className="w-14">{player.ttr}</span>
      </div>

      <DropdownMenu open={dropdownOpen} onOpenChange={handleDropdownChange}>
        <DropdownMenuContent
          className="w-48"
          anchor={{
            getBoundingClientRect: () => DOMRect.fromRect({ x: position.x, y: position.y, width: 0, height: 0 }),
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
