import type { TeamGame } from "@/types/server";

export default function TeamGames({ games }: { games: TeamGame[] }) {
  if (!games.length) return null;
  return (
    <ol className="text-xs text-muted-foreground tabular-nums">
      {games.map((game) => {
        const sets = game.sets.split(" ");
        const won = sets.filter((s) => {
          const [a, b] = s.split(":").map(Number);
          return a > b;
        }).length;
        return (
          <li key={game.id} className="flex items-baseline justify-between gap-3 py-0.5">
            <span className="min-w-0 truncate">
              <span className={game.winner === 1 ? "text-foreground" : undefined}>{game.home}</span>
              {" – "}
              <span className={game.winner === 2 ? "text-foreground" : undefined}>{game.away}</span>
            </span>
            <span className="shrink-0">
              {won}:{sets.length - won} ({game.sets.replaceAll(" ", ", ")})
            </span>
          </li>
        );
      })}
    </ol>
  );
}
