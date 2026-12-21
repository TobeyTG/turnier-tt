import { useMutation } from "@tanstack/react-query";
import { open } from "@tauri-apps/plugin-dialog";
import { readFile } from "@tauri-apps/plugin-fs";
import { FileDown } from "lucide-react";
import { toast } from "sonner";
import { commands } from "@/bindings";
import { Button } from "@/components/ui/button";

/** Takes over the participant file from click-TT: Spielklassen, players and pairs. */
export function ImportClickTtButton() {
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
    },
  });
  return (
    <Button variant="outline" onClick={() => importFile.mutate()} disabled={importFile.isPending}>
      <FileDown />
      click-TT importieren
    </Button>
  );
}
