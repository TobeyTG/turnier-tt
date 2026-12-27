import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { commands } from "@/bindings";
import { tournamentQuery } from "@/queries";
import type { TournamentValues } from "../lib/tournamentSchema";

/** Saves only what changed, into the latest state: another computer may have changed the rest. */
export function useSaveTournament(meta?: { shownAtField: boolean }) {
  const queryClient = useQueryClient();
  const { data: shown } = useSuspenseQuery({ ...tournamentQuery, select: (t) => t.uuid });
  return useMutation({
    meta,
    // One after the other, or two quick changes would each undo the other.
    scope: { id: "tournament" },
    mutationFn: async (change: Partial<TournamentValues>) => {
      const latest = await commands.getTournament();
      // E.g. the main computer stopped, and this one is back to its own tournament.
      if (latest.uuid !== shown) throw new Error("Nicht gespeichert: Inzwischen ist ein anderes Turnier geöffnet.");
      return commands.createOrUpdateTournament({ ...latest, ...change });
    },
    onSuccess: (saved) => queryClient.setQueryData(tournamentQuery.queryKey, saved),
  });
}
