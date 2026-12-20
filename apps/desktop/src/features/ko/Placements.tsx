import type { MatchDetails } from "@/types/db";
import { entryMeta, playerName } from "@/utils/format";
import { placements } from "./placements";

/** The places decided once the final is played; nothing before. */
export function Placements({ ko }: { ko: MatchDetails[] }) {
  const ranked = placements(ko);
  if (ranked.length === 0) return null;
  return (
    <section aria-label="Platzierungen">
      <h2 className="mb-2 font-heading text-lg font-semibold">Platzierungen</h2>
      <ol className="flex flex-col">
        {ranked.map(({ place, player, partner }) => (
          <li key={player.id} className="flex items-baseline gap-3 border-t py-1.5 first:border-t-0">
            <span className="w-8 font-semibold tabular-nums">{place}.</span>
            <span className="font-medium">{playerName(player, partner)}</span>
            <span className="text-sm text-muted-foreground">{entryMeta(player, partner)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
