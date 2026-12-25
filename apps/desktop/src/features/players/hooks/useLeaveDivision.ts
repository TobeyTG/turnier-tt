import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { commands, type Participant_Serialize as Participant } from "@/bindings";
import { impactOf, impactText, involving } from "@/features/matches/lib/impact";
import { divisionMatchesQuery } from "@/queries";
import type { Division } from "@/types/db";
import { confirm } from "@/utils/confirm";
import { playerName } from "@/utils/format";

export function useLeaveDivision(division: Pick<Division, "id" | "name">) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ player, partner }: Participant) => {
      const name = playerName(player, partner);
      const matches = await queryClient.query(divisionMatchesQuery(division.id));
      const ok = await confirm({
        title: `${name} aus ${division.name} abmelden?`,
        description: `${partner ? "Beide Spieler verlassen die Klasse, bleiben" : "Der Spieler verlässt die Klasse, bleibt"} aber im Turnier. ${impactText(impactOf(matches.filter(involving(player.id))))}`,
        confirmLabel: "Abmelden",
      });
      if (!ok) return;
      await commands.leaveDivision(player.id, division.id);
      toast.success(`${name} abgemeldet`);
    },
  });
}
