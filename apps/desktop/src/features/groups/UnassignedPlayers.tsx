import { useSuspenseQuery } from "@tanstack/react-query";
import { playersWithoutGroupQuery } from "@/queries";
import { DraggablePlayer } from "./DraggablePlayer";

export function UnassignedPlayers({ divisionId }: { divisionId: number }) {
  const { data: players } = useSuspenseQuery(playersWithoutGroupQuery(divisionId));
  if (players.length === 0) return null;
  return (
    <aside className="sticky top-20 w-56 shrink-0 self-start border-l pl-5 text-sm">
      <h3 className="font-semibold">Ohne Gruppe</h3>
      <p className="mb-3 text-sm text-muted-foreground">In eine Gruppe ziehen</p>
      <div className="flex flex-col">
        {players.map((player) => (
          <DraggablePlayer
            key={player.id}
            playerId={player.id}
            label={`${player.last_name}, ${player.first_name}`}
            className="-mx-2 rounded-md px-2 py-1.5 hover:bg-muted"
          >
            <div className="font-medium">
              {player.last_name}, {player.first_name}
            </div>
            <div className="text-xs text-muted-foreground">
              {player.club ?? "ohne Verein"} · {player.ttr}
            </div>
          </DraggablePlayer>
        ))}
      </div>
    </aside>
  );
}
