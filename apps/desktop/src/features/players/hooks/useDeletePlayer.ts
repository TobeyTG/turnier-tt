import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { commands } from "@/bindings";
import { impactOf, impactText, involving } from "@/features/matches/lib/impact";
import { finishedMatchesQuery, openMatchesQuery } from "@/queries";
import type { Player } from "@/types/db";
import { confirm } from "@/utils/confirm";

export function useDeletePlayer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (player: Player) => {
      const name = `${player.first_name} ${player.last_name}`.trim();
      const [open, finished] = await Promise.all([
        queryClient.query(openMatchesQuery),
        queryClient.query(finishedMatchesQuery),
      ]);
      const impact = impactText(impactOf([...open, ...finished].filter(involving(player.id))));
      const ok = await confirm({
        title: `${name} löschen?`,
        description: player.team
          ? `Die Mannschaft verschwindet aus der Spielklasse, mit allen ihren Mannschaftskämpfen. Die Spieler bleiben im Turnier. ${impact}`
          : `Der Spieler wird aus allen Spielklassen und Gruppen entfernt. ${impact}`,
        confirmLabel: "Löschen",
      });
      if (!ok) return false;
      await commands.deletePlayerById(player.id);
      toast.success(`${name} wurde gelöscht`);
      return true;
    },
  });
}
