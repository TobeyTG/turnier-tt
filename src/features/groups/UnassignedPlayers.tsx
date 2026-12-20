import { useSuspenseQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { playersWithoutGroupQuery } from "@/queries";
import { DraggablePlayer } from "./DraggablePlayer";

export function UnassignedPlayers({ divisionId }: { divisionId: number }) {
  const { data: players } = useSuspenseQuery(playersWithoutGroupQuery(divisionId));
  return (
    <Card className="w-72 shrink-0 self-start">
      <CardHeader>
        <CardTitle>Ohne Gruppe</CardTitle>
        <CardDescription>{players.length ? "In eine Gruppe ziehen" : "Alle Spieler sind eingeteilt"}</CardDescription>
      </CardHeader>
      {players.length > 0 && (
        <CardContent className="flex flex-col gap-1">
          {players.map((player) => (
            <DraggablePlayer
              key={player.id}
              playerId={player.id}
              className="rounded-lg border px-3 py-2 text-sm hover:bg-muted"
            >
              <div className="font-medium">
                {player.last_name}, {player.first_name}
              </div>
              <div className="text-xs text-muted-foreground">
                {player.club ?? "ohne Verein"} · {player.ttr}
              </div>
            </DraggablePlayer>
          ))}
        </CardContent>
      )}
    </Card>
  );
}
