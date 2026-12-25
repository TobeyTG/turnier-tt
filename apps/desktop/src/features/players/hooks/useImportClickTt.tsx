import { useMutation } from "@tanstack/react-query";
import { open } from "@tauri-apps/plugin-dialog";
import { readFile } from "@tauri-apps/plugin-fs";
import { useState } from "react";
import { toast } from "sonner";
import { commands, type Withdrawal } from "@/bindings";
import { WithdrawnDialog } from "../components/WithdrawnDialog";

export function useImportClickTt() {
  const [withdrawn, setWithdrawn] = useState<Withdrawal[]>([]);
  const importFile = useMutation({
    mutationFn: async () => {
      const path = await open({ filters: [{ name: "click-TT-Teilnehmer", extensions: ["xml"] }] });
      if (typeof path !== "string") return undefined;
      return commands.importClicktt(Array.from(await readFile(path)));
    },
    onSuccess: (summary) => {
      if (!summary) return;
      toast.success(
        `${summary.entries} Meldungen übernommen, ${summary.players_created} neue Spieler, ${summary.divisions_created} neue Spielklassen`,
        {
          description: summary.waiting_list.length
            ? `Auf der Warteliste, nicht gemeldet: ${summary.waiting_list.join(", ")}`
            : undefined,
          duration: summary.waiting_list.length ? 20_000 : undefined,
        },
      );
      setWithdrawn(summary.withdrawn);
    },
  });
  return {
    run: () => importFile.mutate(),
    pending: importFile.isPending,
    dialog: withdrawn.length > 0 && <WithdrawnDialog withdrawn={withdrawn} onClose={() => setWithdrawn([])} />,
  };
}
