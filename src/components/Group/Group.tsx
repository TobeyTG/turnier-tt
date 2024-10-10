import { getGroupById } from "@/backend/group";
import { useQuery } from "@tanstack/react-query";
import { useDroppable } from "@dnd-kit/core";
import { getPlayersByGroupID } from "@/backend/group-player";
import { calculateAverageTTR } from "@/utils/tournament";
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

  const playersQuery = useQuery({
    queryKey: ["players-in-group", groupID],
    queryFn: () => getPlayersByGroupID(groupID),
  });

  const group = groupQuery.data;
  const players = playersQuery.data || [];

  return (
    <div className="flex w-max flex-col" ref={setNodeRef} style={style}>
      <div className="flex gap-2">
        <span className="mr-14"> Gruppe: {group?.name}</span>
        <span>(Q-TTR Ø: {calculateAverageTTR(players)}) </span>
      </div>
      <div className="flex gap-2 border-b-2 border-solid border-sky-500 font-bold">
        <span className="">PO</span>
        <span className="mr-24">NAME</span>
        <span className="">SN</span>
        <span className="mr-20">VEREIN</span>
        <span className="">FP</span>
      </div>
      <div>
        {players.length > 0 && group ? (
          players.map((player, index) => (
            <PlayerComponent key={player.id} player={player} index={index} group={group} />
          ))
        ) : (
          <div className="flex items-center justify-center">&lt;Keine Spieler&gt;</div>
        )}
      </div>
    </div>
  );
}
