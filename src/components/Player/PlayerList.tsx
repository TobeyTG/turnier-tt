import { getPlayersByDivisionIdNotInGroup } from "@/backend/player";
import { useDraggable } from "@dnd-kit/core";
import { useQuery } from "@tanstack/react-query";
import { Player } from "@/types/db";
interface PlayerListProps {
  divisionId: number;
}

export default function PlayerListComponent({ divisionId }: PlayerListProps) {
  const playersQuery = useQuery({
    queryKey: ["players-list-no-group", divisionId],
    queryFn: () => getPlayersByDivisionIdNotInGroup(divisionId),
    enabled: !!divisionId,
  });

  if (playersQuery.isLoading) {
    return <div>Loading...</div>;
  }

  if (playersQuery.isError) {
    return <div>Error...</div>;
  }

  if (!playersQuery.data?.length || playersQuery.data.length === 0) {
    return <div>Keine Spieler eingetragen</div>;
  }

  return (
    <div className="flex flex-col gap-2 border-2 border-solid border-black p-2">
      {playersQuery.data.map((player: Player) => (
        <PlayerComponent key={player.id} {...player} />
      ))}
    </div>
  );
}

interface PlayerComponentProps {
  id: number;
  first_name: string;
  last_name: string;
}

function PlayerComponent({ id, first_name, last_name }: PlayerComponentProps) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({
    id: "player-" + id,
  });

  const style = transform
    ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
      }
    : undefined;
  return (
    <div className="flex gap-2" ref={setNodeRef} style={style} {...listeners} {...attributes}>
      <span>{id}</span>
      <span>{first_name}</span>
      <span>{last_name}</span>
    </div>
  );
}
