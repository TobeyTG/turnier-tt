import { KoEntrant_Serialize } from "@/bindings";

interface KoPlayerListProps {
  entrants: KoEntrant_Serialize[];
}

export default function KoPlayerListComponent({ entrants }: KoPlayerListProps) {
  if (!entrants.length) {
    return <div>Keine Spieler qualifiziert</div>;
  }
  return (
    <div className="flex flex-col gap-2 border-2 border-solid border-black p-2">
      {entrants.map(({ player, group, place }) => (
        <div key={player.id} className="flex gap-2">
          <span className="w-16">{group ? `${group}${place}` : `#${place}`}</span>
          <span>
            {player.last_name}, {player.first_name}
          </span>
        </div>
      ))}
    </div>
  );
}
