import { useMutation } from "@tanstack/react-query";
import { open } from "@tauri-apps/plugin-dialog";
import { readFile } from "@tauri-apps/plugin-fs";
import { FileDown } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { commands, type Withdrawal } from "@/bindings";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";

const key = (w: Withdrawal) => `${w.division_id}-${w.player_id}`;

export function ImportClickTtButton() {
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
  return (
    <>
      <Button variant="outline" onClick={() => importFile.mutate()} disabled={importFile.isPending}>
        <FileDown />
        click-TT importieren
      </Button>
      {withdrawn.length > 0 && <WithdrawnDialog withdrawn={withdrawn} onClose={() => setWithdrawn([])} />}
    </>
  );
}

function WithdrawnDialog({ withdrawn, onClose }: { withdrawn: Withdrawal[]; onClose: () => void }) {
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const chosen = withdrawn.filter((w) => !skipped.has(key(w)));
  const remove = useMutation({
    mutationFn: async () => {
      for (const w of chosen) {
        await (w.drawn
          ? commands.withdrawPlayer(w.division_id, w.player_id)
          : commands.leaveDivision(w.player_id, w.division_id));
      }
    },
    onSuccess: () => {
      toast.success(`${chosen.length} Abmeldungen ausgetragen`);
      onClose();
    },
  });
  const toggle = (w: Withdrawal, checked: boolean) =>
    setSkipped((s) => {
      const next = new Set(s);
      if (checked) next.delete(key(w));
      else next.add(key(w));
      return next;
    });

  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>In click-TT abgemeldet</AlertDialogTitle>
          <AlertDialogDescription>
            Diese Meldungen stehen nicht mehr in der Datei. Ausgewählte werden aus der Spielklasse ausgetragen.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex max-h-80 flex-col gap-3 overflow-y-auto">
          {withdrawn.map((w) => (
            <Field key={key(w)} orientation="horizontal" className="items-start">
              <Checkbox
                id={`withdrawn-${key(w)}`}
                checked={!skipped.has(key(w))}
                onCheckedChange={(checked) => toggle(w, !!checked)}
              />
              <div className="flex flex-col gap-0.5">
                <FieldLabel htmlFor={`withdrawn-${key(w)}`}>{w.name}</FieldLabel>
                <FieldDescription>
                  {w.division}
                  {w.drawn && " · schon ausgelost: alle offenen Spiele gehen kampflos verloren"}
                </FieldDescription>
              </div>
            </Field>
          ))}
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>Alle behalten</AlertDialogCancel>
          <Button variant="destructive" disabled={!chosen.length || remove.isPending} onClick={() => remove.mutate()}>
            {chosen.length} austragen
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
