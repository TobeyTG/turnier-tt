import { getGroupById } from "@/backend/group";
import { useQuery } from "@tanstack/react-query";
import { useDroppable } from "@dnd-kit/core";
import { getPlayersByGroupID } from "@/backend/group-player";
import { getMatchesByGroupID } from "@/backend/match";
import { calculateAverageTTR } from "@/utils/tournament";
import PlayerComponent from "./Player";
import { useMemo } from "react";
import { sortPlayers } from "@/utils/matchUtils";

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

  const matchesQuery = useQuery({
    queryKey: ["matches-in-group", groupID],
    queryFn: () => getMatchesByGroupID(groupID),
  });

  const group = groupQuery.data;
  const averageTTR = useMemo(() => {
    return calculateAverageTTR(playersQuery.data || []);
  }, [playersQuery.data]);

  const sortedPlayers = useMemo(() => {
    return sortPlayers(playersQuery.data || [], matchesQuery.data || []);
  }, [playersQuery.data, matchesQuery.data]);

  const matches = matchesQuery.data || [];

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
        {sortedPlayers.length > 0 && group ? (
          sortedPlayers.map((player, index) => (
            <PlayerComponent
              key={player.id}
              player={player}
              index={index}
              group={group}
              matches={matches.filter((match) => match.player1?.id === player.id || match.player2?.id === player.id)}
            />
          ))
        ) : (
          <div className="flex items-center justify-center">&lt;Keine Spieler&gt;</div>
        )}
      </div>
    </div>
  );
}
