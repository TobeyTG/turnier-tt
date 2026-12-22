import { useMutation } from "@tanstack/react-query";
import { open } from "@tauri-apps/plugin-dialog";
import { toast } from "sonner";
import { importPlayersCSV } from "@/utils/csv";

export function useImportCsv() {
  return useMutation({
    mutationFn: async () => {
      const file = await open({ filters: [{ name: "CSV", extensions: ["csv"] }] });
      return typeof file === "string" ? importPlayersCSV(file) : undefined;
    },
    onSuccess: (count) => count !== undefined && toast.success(`${count} Spieler importiert`),
  });
}
