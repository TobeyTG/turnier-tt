import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { commands } from "@/bindings";
import { printOrOpenSheet } from "@/features/print/lib/matchSheet";
import { tournamentQuery } from "@/queries";

export function useMatchCommands() {
  const { data: printer } = useSuspenseQuery({ ...tournamentQuery, select: (t) => t.printer ?? "" });
  const release = useMutation({ mutationFn: (matchId: number) => commands.assignTable(matchId, null) });
  const printSheet = useMutation({ mutationFn: (matchId: number) => printOrOpenSheet(matchId, printer) });
  return { release: release.mutate, printSheet: printSheet.mutate };
}
