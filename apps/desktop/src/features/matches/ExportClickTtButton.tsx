import { useMutation } from "@tanstack/react-query";
import { save } from "@tauri-apps/plugin-dialog";
import { writeTextFile } from "@tauri-apps/plugin-fs";
import { FileUp } from "lucide-react";
import { toast } from "sonner";
import { commands } from "@/bindings";
import { Button } from "@/components/ui/button";

export function ExportClickTtButton() {
  const exportFile = useMutation({
    mutationFn: async () => {
      const result = await commands.exportClicktt();
      if (!result)
        throw new Error("Erst die Teilnehmer aus click-TT importieren: In deren Datei kommen die Ergebnisse.");
      const path = await save({
        defaultPath: "Ergebnisse-click-TT.xml",
        filters: [{ name: "click-TT-Ergebnisse", extensions: ["xml"] }],
      });
      if (!path) return undefined;
      await writeTextFile(path, result.xml);
      return result;
    },
    onSuccess: (result) => {
      if (!result) return;
      toast.success(`${result.matches} Spiele für click-TT gespeichert`, {
        description: result.skipped
          ? `${result.skipped} Spiele fehlen, weil ein Spieler nicht aus click-TT kommt.`
          : "Die Datei in click-TT beim Turnier unter Ergebnisse hochladen.",
      });
    },
  });
  return (
    <Button variant="outline" onClick={() => exportFile.mutate()} disabled={exportFile.isPending}>
      <FileUp />
      click-TT-Export
    </Button>
  );
}
