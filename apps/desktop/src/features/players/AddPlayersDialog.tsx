import { useState } from "react";
import { queryOptions, useMutation, useQuery } from "@tanstack/react-query";
import { UserPlus } from "lucide-react";
import { toast } from "sonner";
import { commands } from "@/bindings";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { groupsQuery } from "@/queries";
import { cn } from "@/utils/cn";

const candidatesQuery = (divisionId: number) =>
  queryOptions({
    queryKey: ["divisions", divisionId, "candidates"],
    queryFn: () => commands.getCandidates(divisionId),
  });

/** Picks several existing players at once and registers them for the Spielklasse. */
export function AddPlayersDialog({ divisionId, divisionName }: { divisionId: number; divisionName: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <UserPlus />
        Spieler hinzufügen
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        {open && <Picker divisionId={divisionId} divisionName={divisionName} onDone={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function Picker({
  divisionId,
  divisionName,
  onDone,
}: {
  divisionId: number;
  divisionName: string;
  onDone: () => void;
}) {
  const { data: candidates = [] } = useQuery(candidatesQuery(divisionId));
  const { data: groups = [] } = useQuery(groupsQuery(divisionId));
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<Set<number>>(new Set());

  const needle = search.trim().toLowerCase();
  const shown = candidates.filter(({ player }) =>
    `${player.first_name} ${player.last_name} ${player.club ?? ""}`.toLowerCase().includes(needle),
  );
  const fitting = shown.filter((c) => !c.reason);
  const toggle = (id: number) =>
    setPicked((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const add = useMutation({
    mutationFn: () => commands.enrollPlayers(divisionId, [...picked]),
    onSuccess: (count) => {
      toast.success(`${count} Spieler in ${divisionName} gemeldet`);
      onDone();
    },
  });

  return (
    <>
      <DialogHeader>
        <DialogTitle>Spieler hinzufügen</DialogTitle>
        <DialogDescription>
          Alle Spieler des Turniers, die noch nicht in {divisionName} gemeldet sind. Wer nicht in die Klasse passt, ist
          ausgegraut.
        </DialogDescription>
      </DialogHeader>
      <div className="flex items-center gap-2">
        <Input
          autoFocus
          placeholder="Name oder Verein suchen"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Spieler suchen"
        />
        <Button
          variant="outline"
          disabled={fitting.length === 0}
          onClick={() => setPicked(new Set([...picked, ...fitting.map((c) => c.player.id)]))}
        >
          Alle passenden
        </Button>
      </div>
      <ul className="-mx-1 max-h-80 overflow-y-auto" aria-label="Spieler">
        {shown.map(({ player, reason }) => (
          <li key={player.id}>
            <label
              className={cn(
                "flex items-center gap-3 rounded-md px-1 py-1.5",
                reason ? "text-muted-foreground" : "cursor-pointer hover:bg-muted/50",
              )}
            >
              <Checkbox checked={picked.has(player.id)} disabled={!!reason} onCheckedChange={() => toggle(player.id)} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">
                  {player.last_name}, {player.first_name}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {reason ?? [player.club, `TTR ${player.ttr}`, player.birth_year].filter(Boolean).join(" · ")}
                </span>
              </span>
            </label>
          </li>
        ))}
        {shown.length === 0 && (
          <li className="py-6 text-center text-sm text-muted-foreground">
            {candidates.length ? "Niemand gefunden" : "Alle Spieler sind schon gemeldet"}
          </li>
        )}
      </ul>
      {groups.length > 0 && picked.size > 0 && (
        <p className="text-sm text-warning">
          Die Gruppen sind schon ausgelost: Neue Spieler stehen in keiner Gruppe, bis du sie einer zuordnest.
        </p>
      )}
      <DialogFooter>
        <Button disabled={picked.size === 0 || add.isPending} onClick={() => add.mutate()}>
          {picked.size ? `${picked.size} hinzufügen` : "Hinzufügen"}
        </Button>
      </DialogFooter>
    </>
  );
}
