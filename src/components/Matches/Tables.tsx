import { Division, Group, Match, Player } from "@/types/db";
import { useDroppable } from "@dnd-kit/core";
import { useEffect, useState } from "react";

interface TablesProps {
  matches: [Match, Player, Player, Group, Division][];
}

export default function Tables({ matches }: TablesProps) {
  return (
    <div className="flex max-h-fit w-2/3 flex-row flex-wrap gap-x-10 gap-y-12 p-6">
      {Array.from({ length: 10 }, (_, i) => (
        <Table
          key={i}
          number={i + 1}
          match={matches && matches.find((match) => match[0].table_name === (i + 1).toString())}
        />
      ))}
    </div>
  );
}

interface TableProps {
  number: number;
  match?: [Match, Player, Player, Group, Division];
}

function Table({ number, match }: TableProps) {
  const { isOver, setNodeRef } = useDroppable({
    id: "table-" + number,
  });

  const [duration, setDuration] = useState<string>("00:00");

  useEffect(() => {
    if (match && match[0].match_date) {
      const startTime = new Date(match[0].match_date);
      const intervalId = setInterval(() => {
        const now = new Date();
        const diff = Math.floor((now.getTime() - startTime.getTime()) / 1000);

        const minutes = String(Math.floor(diff / 60)).padStart(2, "0");
        const seconds = String(diff % 60).padStart(2, "0");
        setDuration(`${minutes}:${seconds}`);
      }, 5000);

      return () => clearInterval(intervalId);
    }
  }, [match]);

  const style = {
    color: isOver ? "green" : undefined,
  };

  return (
    <div ref={setNodeRef} className="relative h-fit max-h-fit min-h-fit">
      <svg
        viewBox="0 0 247 137"
        className="text-table w-48"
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
            <span className="font-bold text-white">{match[1].last_name}</span>
          </div>
          <div className="absolute left-1/2 top-0 mt-2 -translate-x-1/2 transform">
            <span className="font-bold text-white">{match[2].last_name}</span>
          </div>
          <div className="absolute left-1/4 top-0 -mt-6 -translate-x-1/2 transform">
            <span className="font-bold text-green-600">{duration}</span>
          </div>
        </>
      )}
    </div>
  );
}
