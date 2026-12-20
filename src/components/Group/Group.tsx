import { getGroupById } from "@/backend/group";
import { useQuery } from "@tanstack/react-query";
import { useDroppable } from "@dnd-kit/core";
import { commands } from "@/bindings";
import PlayerComponent from "./Player";

interface GroupProps {
  groupID: number;
}

export default function GroupComponent({ groupID }: GroupProps) {
  const { isOver, setNodeRef } = useDroppable({
    id: "group-" + groupID,
  });

  const style = {
    color: isOver ? "green" : undefined,
  };

  const groupQuery = useQuery({
    queryKey: ["group-component", groupID],
    queryFn: () => getGroupById(groupID),
  });

  const standingsQuery = useQuery({
    queryKey: ["group-standings", groupID],
    queryFn: () => commands.getGroupStandings(groupID),
  });

  const group = groupQuery.data;
  const standings = standingsQuery.data ?? [];
  const averageTTR = standings.length
    ? Math.round(standings.reduce((sum, { player }) => sum + player.ttr, 0) / standings.length)
    : 0;

  return (
    <div className="flex max-w-[50%] flex-col" ref={setNodeRef} style={style}>
      <div className="flex gap-2">
        <span className="mr-14"> Gruppe: {group?.name}</span>
        <span>(Q-TTR Ø: {averageTTR}) </span>
      </div>
      <div className="flex items-center gap-2 border-b-2 border-solid border-sky-500 font-bold">
        <span className="w-12 pl-2">POS</span>
        <span className="w-48">NAME</span>
        <span className="w-48">VEREIN</span>
        <span className="w-14">SPIELE</span>
        <span className="w-14">SÄTZE</span>
        <span className="w-14">BÄLLE</span>
        <span className="w-14">TTR</span>
      </div>
      <div>
        {standings.length > 0 && group ? (
          standings.map((standing) => <PlayerComponent key={standing.player.id} standing={standing} group={group} />)
        ) : (
          <div className="flex items-center justify-center">&lt;Keine Spieler&gt;</div>
        )}
      </div>
    </div>
  );
}
