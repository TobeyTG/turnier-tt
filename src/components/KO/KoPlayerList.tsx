import { useDraggable } from "@dnd-kit/core";
import { Player } from "@/types/db";

interface KoPlayerListProps {
  players: Player[];
}

export default function KoPlayerListComponent({ players }: KoPlayerListProps) {
  if (!players.length) {
    return <div>Keine Spieler eingetragen</div>;
  }
  return (
    <div className="flex flex-col gap-2 border-2 border-solid border-black p-2">
      {players.map((player: Player) => (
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
