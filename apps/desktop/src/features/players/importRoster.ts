import { useMutation, useQueryClient } from "@tanstack/react-query";
import { open } from "@tauri-apps/plugin-dialog";
import { readFile } from "@tauri-apps/plugin-fs";
import { toast } from "sonner";
import { commands } from "@/bindings";
import { decodeText, parseRoster } from "@/utils/roster";

export function useImportRoster() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const file = await open({ filters: [{ name: "CSV", extensions: ["csv", "txt"] }] });
      if (typeof file !== "string") return undefined;
      return commands.importRoster(parseRoster(decodeText(await readFile(file))));
    },
    onSuccess: (count) => {
      if (count === undefined) return;
      void queryClient.invalidateQueries({ queryKey: ["roster"] });
      toast.success(`${count.toLocaleString("de")} Spieler in der Spielerliste`);
    },
  });
}
