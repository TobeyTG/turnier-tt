import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "@tanstack/react-router";
import { toast } from "sonner";
import { commands } from "@/bindings";
import { impactOf, impactText } from "@/features/matches/lib/impact";
import { divisionMatchesQuery } from "@/queries";
import type { Division } from "@/types/db";
import { confirm } from "@/utils/confirm";

export function useDeleteDivision() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { divisionId: openId } = useParams({ strict: false });
  return useMutation({
    mutationFn: async ({ id, name }: Pick<Division, "id" | "name">) => {
      const impact = impactText(impactOf(await queryClient.query(divisionMatchesQuery(id))));
      const ok = await confirm({
        title: `${name} löschen?`,
        description: `Die Klasse verschwindet mit allen Meldungen und Gruppen. ${impact}`,
        confirmLabel: "Endgültig löschen",
      });
      if (!ok) return;
      await commands.deleteDivisionById(id);
      toast.success(`${name} wurde gelöscht`);
      if (openId === id) void navigate({ to: "/divisions" });
    },
  });
}
