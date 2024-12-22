import { Division, Group, Match, MatchSet, Player, Tournament } from "@/types/db";
import { useDroppable } from "@dnd-kit/core";
import { useEffect, useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { removeMatchFromTable } from "@/backend/match";
import { QueryClient, useQueryClient } from "@tanstack/react-query";
import { generateMatchSheet, printfile } from "@/backend/print";

interface TablesProps {
  matches: [Match, Player, Player, Group, Division, MatchSet[]][];
  setDialogOpen: (open: boolean) => void;
  setDialogMatch: (match: [Match, Player, Player, Group, Division, MatchSet[]]) => void;
  tournament: Tournament | undefined;
}

export default function Tables({ matches, setDialogOpen, setDialogMatch, tournament }: TablesProps) {
  const [currentTime, setCurrentTime] = useState<Date>(new Date());
  const queryClient = useQueryClient();

  useEffect(() => {
    const intervalId = setInterval(() => {
      setCurrentTime(new Date());
    }, 5000);

    return () => clearInterval(intervalId);
  }, []);

  return (
    <div className="flex max-h-fit w-2/3 flex-row flex-wrap gap-x-10 gap-y-12 p-6">
      {Array.from({ length: tournament?.table_number || 10 }, (_, i) => (
        <Table
          key={i}
          number={i + 1}
          match={matches && matches.find((match) => match[0].table_name === (i + 1).toString())}
          currentTime={currentTime}
          queryClient={queryClient}
          setDialogOpen={setDialogOpen}
          setDialogMatch={setDialogMatch}
          tournament={tournament}
        />
      ))}
    </div>
  );
}

interface TableProps {
  number: number;
  match?: [Match, Player, Player, Group, Division, MatchSet[]];
  currentTime: Date;
  queryClient: QueryClient;
  setDialogOpen: (open: boolean) => void;
  setDialogMatch: (match: [Match, Player, Player, Group, Division, MatchSet[]]) => void;
  tournament: Tournament | undefined;
}

function Table({ number, match, currentTime, queryClient, setDialogOpen, setDialogMatch, tournament }: TableProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isLocked, setIsLocked] = useState(false);

  const handleRightClick = (event: React.MouseEvent) => {
    event.preventDefault();
    setPosition({ x: event.clientX, y: event.clientY });
    setDropdownOpen(true);
  };

  const handleDoubleClick = () => {
    if (!match) {
      return;
    }
    setDialogOpen(true);
    setDialogMatch(match);
  };

  const handleDropdownChange = (isOpen: boolean) => {
    setDropdownOpen(isOpen);
  };

  const { isOver, setNodeRef } = useDroppable({
    id: `table-${number}-${isLocked ? "locked" : "unlocked"}`,
  });

  const calculateDuration = () => {
    if (match && match[0].match_date) {
      const startTime = new Date(match[0].match_date);
      const diff = Math.floor((currentTime.getTime() - startTime.getTime()) / 1000);

      const minutes = String(Math.floor(diff / 60)).padStart(2, "0");
      const seconds = String(diff % 60).padStart(2, "0");
      if (diff >= 0) return `${minutes}:${seconds}`;
      return "00:00";
    }
    return "00:00";
  };

  const duration = calculateDuration();

  const style = {
    color: isOver ? "green" : isLocked ? "grey" : undefined,
  };

  const handleDelete = async () => {
    if (!match) return;
    await removeMatchFromTable(match[0]);
    queryClient.invalidateQueries({ queryKey: ["matches-not-done"] });
  };

  const handlePrint = async () => {
    if (match && match[0].id !== undefined) {
      const path = await generateMatchSheet(match[0].id);

      await printfile({
        id: tournament?.printer || "",
        name: "Match Sheet",
        path: path,
        remove_temp: true,
        print_setting: {
          paper: "A5",
          color_type: "monochrome",
          orientation: "portrait",
          method: "simplex",
          range: {
            from: 1,
            to: 1,
          },
        },
      });
    }
  };

  const handleLock = async () => {
    if (match) {
      handleDelete();
    }
    setIsLocked((prev) => !prev);
  };

  return (
    <div
      ref={setNodeRef}
      className="relative h-fit max-h-fit min-h-fit hover:cursor-pointer"
      onContextMenu={handleRightClick}
      onDoubleClick={handleDoubleClick}
    >
      <svg
        viewBox="0 0 247 137"
        className="w-48 text-table"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={style}
      >
        <path d="M7 6.5H6.5V7V129.583V130.083H7H241H241.5V129.583V7V6.5H241H7Z" fill="currentColor" stroke="white" />
        <line x1="7" y1="66.7162" x2="91.7944" y2="66.7162" stroke="white" />
        <line x1="156.206" y1="66.7162" x2="241" y2="66.7162" stroke="white" />
        <rect x="124" y="7" width="7" height="123" fill="#BCBBBB" />
        <rect x="1" y="1" width="245" height="135" stroke="black" strokeWidth="2" />
      </svg>

      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 transform">
        <span className="text-4xl font-bold text-white">{number}</span>
      </div>
      {match && (
        <>
          <div className="absolute bottom-0 left-1/2 mb-2 -translate-x-1/2 transform">
            <span className="font-bold text-white">{match[2].last_name}</span>
          </div>
          <div className="absolute left-1/2 top-0 mt-2 -translate-x-1/2 transform">
            <span className="font-bold text-white">{match[1].last_name}</span>
          </div>
          <div className="absolute left-1/4 top-0 -mt-6 -translate-x-1/2 transform">
            <span className="font-bold text-green-600">{duration}</span>
          </div>
        </>
      )}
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
          <DropdownMenuLabel>Tisch {number}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleDelete}>zurücknehmen</DropdownMenuItem>
          <DropdownMenuItem onClick={handlePrint}>neu drucken</DropdownMenuItem>
          <DropdownMenuItem onClick={handleLock}>{isLocked ? "Tisch entsperren" : "Tisch sperren"}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
