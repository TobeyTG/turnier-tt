import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { commands } from "@/bindings";
import { tournamentQuery } from "@/queries";
import type { TournamentValues } from "../lib/tournamentSchema";

/** Saves only what changed, as another computer may have changed the rest. */
export function useSaveTournament(meta?: { shownAtField: boolean }) {
  const queryClient = useQueryClient();
  const { data: shown } = useSuspenseQuery(tournamentQuery);
  return useMutation({
    meta,
    // One after the other, or an older answer could replace a newer one.
    scope: { id: "tournament" },
    mutationFn: (change: Partial<TournamentValues>) => commands.changeTournament(shown.uuid ?? "", change),
    onSuccess: ({ tournament, live_missed }) => {
      queryClient.setQueryData(tournamentQuery.queryKey, tournament);
      if (live_missed)
        toast.warning("Turnier-TT Live hat die letzten Änderungen nicht bekommen", {
          description: tournament.self_scoring
            ? "Handys nehmen dort weiter Ergebnisse an, die hier nicht mehr ankommen. Sag es in der Halle an."
            : "Sie fehlen dort, bis du die Übertragung wieder startest.",
          duration: 15_000,
        });
    },
  });
}
