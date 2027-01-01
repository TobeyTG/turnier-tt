import type { TeamGame } from "@/types/server";
import { setNotation } from "@/utils/matchUtils";

export default function TeamGames({ games }: { games: TeamGame[] }) {
  if (!games.length) return null;
  return (
    <ol className="text-xs text-muted-foreground tabular-nums">
      {games.map((game) => {
        const sets = game.sets.split(" ").map((score, set_number) => {
          const [player1_score, player2_score] = score.split(":").map(Number);
          return { set_number, player1_score, player2_score };
        });
        const won = sets.filter((s) => s.player1_score > s.player2_score).length;
        return (
          <li key={game.id} className="flex flex-wrap items-baseline justify-between gap-x-3 py-0.5">
            <span className="min-w-0">
              <span className={game.winner === 1 ? "text-foreground" : undefined}>{game.home}</span>
              {" – "}
              <span className={game.winner === 2 ? "text-foreground" : undefined}>{game.away}</span>
            </span>
            <span className="ml-auto">
              {won}:{sets.length - won} ({setNotation(sets)})
            </span>
          </li>
        );
      })}
    </ol>
  );
}
