import { useSuspenseQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { koEntrantsQuery } from "@/queries";
import { playerName } from "@/utils/format";

/** Who would enter the bracket right now: group places, or all players by seeding. */
export function KoEntrants({ divisionId }: { divisionId: number }) {
  const { data: entrants } = useSuspenseQuery(koEntrantsQuery(divisionId));
  return (
    <Card className="w-72 shrink-0 self-start">
      <CardHeader>
        <CardTitle>Qualifiziert</CardTitle>
        <CardDescription>{entrants.length} Spieler</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-1 text-sm">
        {entrants.map(({ player, partner, group, place }) => (
          <div key={player.id} className="flex gap-3">
            <span className="w-10 text-muted-foreground tabular-nums">{group ? `${group}${place}` : `#${place}`}</span>
            <span className="truncate">{playerName(player, partner)}</span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
