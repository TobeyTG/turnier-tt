import { useMutation } from "@tanstack/react-query";
import { open } from "@tauri-apps/plugin-dialog";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { importPlayersCSV } from "@/utils/csv";

export function ImportPlayersButton() {
  const importFile = useMutation({
    mutationFn: async () => {
      const file = await open({ filters: [{ name: "CSV", extensions: ["csv"] }] });
      return typeof file === "string" ? importPlayersCSV(file) : undefined;
    },
    onSuccess: (count) => count !== undefined && toast.success(`${count} Spieler importiert`),
  });
  return (
    <Button variant="outline" onClick={() => importFile.mutate()} disabled={importFile.isPending}>
      <Upload />
      CSV importieren
    </Button>
  );
}
