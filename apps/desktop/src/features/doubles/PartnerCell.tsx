import { useMutation } from "@tanstack/react-query";
import { commands, type Participant_Serialize as Participant } from "@/bindings";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { playerName } from "@/utils/format";

interface PartnerCellProps {
  divisionId: number;
  participant: Participant;
  /** Players of the division still without a partner. */
  candidates: Participant[];
  mixed: boolean;
}

/** Pairs a player with another unpaired player of the division, or splits the pair again. */
export function PartnerCell({ divisionId, participant, candidates, mixed }: PartnerCellProps) {
  const { player, partner } = participant;
  const pair = useMutation({
    mutationFn: (partnerId: number) => commands.pairPlayers(divisionId, player.id, partnerId),
  });
  const split = useMutation({ mutationFn: () => commands.unpairPlayers(divisionId, player.id) });

  if (partner) {
    return (
      <Button variant="ghost" size="sm" onClick={() => split.mutate()} disabled={split.isPending}>
        Trennen
      </Button>
    );
  }
  const options = candidates.filter((c) => c.player.id !== player.id && (!mixed || c.player.gender !== player.gender));
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" size="sm" disabled={options.length === 0} />}>
        Partner wählen
      </DropdownMenuTrigger>
      <DropdownMenuContent className="max-h-72 w-64 overflow-y-auto">
        {options.map((c) => (
          <DropdownMenuItem key={c.player.id} onClick={() => pair.mutate(c.player.id)}>
            <span className="truncate">{playerName(c.player)}</span>
            <span className="ml-auto text-xs text-muted-foreground tabular-nums">{c.player.ttr}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
