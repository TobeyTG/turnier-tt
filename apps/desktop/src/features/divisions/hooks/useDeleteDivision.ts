import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useMatchRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { commands } from "@/bindings";
import { impactOf, impactText } from "@/features/matches/lib/impact";
import { divisionMatchesQuery } from "@/queries";
import type { Division } from "@/types/db";
import { confirm } from "@/utils/confirm";

export function useDeleteDivision() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const matchRoute = useMatchRoute();
  return useMutation({
    mutationFn: async ({ id, name }: Pick<Division, "id" | "name">) => {
      const impact = impactText(impactOf(await queryClient.query(divisionMatchesQuery(id))));
      const ok = await confirm({
        title: `${name} löschen?`,
        description: `Die Klasse verschwindet mit ihren Meldungen, Gruppen, Spielen und Ergebnissen. ${impact}`,
        confirmLabel: "Endgültig löschen",
      });
      if (!ok) return;
      await commands.deleteDivisionById(id);
      toast.success(`${name} wurde gelöscht`);
      if (matchRoute({ to: "/divisions/$divisionId", params: { divisionId: id }, fuzzy: true }))
        void navigate({ to: "/divisions" });
    },
  });
}
