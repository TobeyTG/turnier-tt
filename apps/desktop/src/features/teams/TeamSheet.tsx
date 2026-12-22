import { useState } from "react";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { toast } from "sonner";
import { type Balance, commands, type Team_Serialize as Team } from "@/bindings";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { individualPlayersQuery, teamBalancesQuery, teamsQuery } from "@/queries";
import type { Player } from "@/types/db";
import { playerName } from "@/utils/format";

/** `team` undefined: closed; "new": a new team. */
export function TeamSheet({
  divisionId,
  team,
  onClose,
}: {
  divisionId: number;
  team: Team | "new" | undefined;
  onClose: () => void;
}) {
  return (
    <Sheet open={team !== undefined} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        {team !== undefined && (
          <TeamForm
            key={team === "new" ? "new" : team.team.id}
            divisionId={divisionId}
            team={team === "new" ? undefined : team}
            onDone={onClose}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function TeamForm({ divisionId, team, onDone }: { divisionId: number; team?: Team; onDone: () => void }) {
  const { data: players } = useSuspenseQuery(individualPlayersQuery);
  const { data: teams } = useSuspenseQuery(teamsQuery(divisionId));
  const { data: balances } = useSuspenseQuery(teamBalancesQuery(divisionId));
  const [name, setName] = useState(team?.team.last_name ?? "");
  const [club, setClub] = useState(team?.team.club ?? "");
  const [members, setMembers] = useState<Player[]>(team?.members ?? []);
  const [search, setSearch] = useState("");

  const taken = new Set(teams.filter((t) => t.team.id !== team?.team.id).flatMap((t) => t.members.map((p) => p.id)));
  const needle = search.trim().toLowerCase();
  const offered = players
    .filter((p) => !taken.has(p.id) && !members.some((m) => m.id === p.id))
    .filter((p) => `${p.first_name} ${p.last_name} ${p.club ?? ""}`.toLowerCase().includes(needle))
    .toSorted((a, b) => Number(b.club === (club || null)) - Number(a.club === (club || null)) || b.ttr - a.ttr)
    .slice(0, 8);

  const move = (index: number, by: number) =>
    setMembers((list) => {
      const next = [...list];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });
  const add = (player: Player) => {
    setMembers((list) => [...list, player]);
    if (!club && player.club) setClub(player.club);
    if (!name && player.club) setName(`${player.club} ${teams.filter((t) => t.team.club === player.club).length + 1}`);
    setSearch("");
  };

  const save = useMutation({
    mutationFn: () =>
      commands.saveTeam(
        divisionId,
        team?.team.id ?? null,
        name,
        club || null,
        members.map((p) => p.id),
      ),
    onSuccess: () => {
      toast.success(team ? "Mannschaft gespeichert" : "Mannschaft angelegt");
      onDone();
    },
  });
  const remove = useMutation({
    mutationFn: () => commands.deletePlayerById(team!.team.id),
    onSuccess: onDone,
  });

  return (
    <>
      <SheetHeader>
        <SheetTitle>{team ? "Mannschaft bearbeiten" : "Neue Mannschaft"}</SheetTitle>
        <SheetDescription>Spieler in der Reihenfolge der Mannschaftsmeldung, der stärkste zuerst</SheetDescription>
      </SheetHeader>
      <div className="flex flex-col gap-5 px-4">
        <Field>
          <FieldLabel htmlFor="team-name">Name</FieldLabel>
          <Input id="team-name" value={name} placeholder="z. B. TTC Nord 1" onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field>
          <FieldLabel htmlFor="team-club">Verein</FieldLabel>
          <Input id="team-club" value={club} onChange={(e) => setClub(e.target.value)} />
        </Field>
        <Field>
          <FieldLabel>Spieler</FieldLabel>
          {members.length === 0 && (
            <FieldDescription>Noch keine Spieler – unten suchen und hinzufügen</FieldDescription>
          )}
          <ol className="flex flex-col divide-y rounded-lg border empty:hidden" aria-label="Aufstellung">
            {members.map((player, index) => (
              <li key={player.id} className="flex items-center gap-2 px-3 py-1.5 text-sm">
                <span className="w-5 text-muted-foreground tabular-nums">{index + 1}</span>
                <span className="flex-1">{playerName(player)}</span>
                <Bilanz balance={balances.find((b) => b.player_id === player.id)} />
                <span className="w-10 text-right text-muted-foreground tabular-nums">{player.ttr}</span>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`${playerName(player)} nach oben`}
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                >
                  <ArrowUp />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`${playerName(player)} nach unten`}
                  disabled={index === members.length - 1}
                  onClick={() => move(index, 1)}
                >
                  <ArrowDown />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`${playerName(player)} entfernen`}
                  onClick={() => setMembers((list) => list.filter((p) => p.id !== player.id))}
                >
                  <X />
                </Button>
              </li>
            ))}
          </ol>
          <Input
            placeholder="Spieler suchen…"
            aria-label="Spieler suchen"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="flex flex-col">
            {offered.map((player) => (
              <button
                key={player.id}
                type="button"
                className="flex cursor-pointer items-center gap-2 rounded-md px-3 py-1.5 text-left text-sm hover:bg-muted"
                onClick={() => add(player)}
              >
                <span className="flex-1">{playerName(player)}</span>
                <span className="text-muted-foreground">{player.club}</span>
                <span className="w-10 text-right text-muted-foreground tabular-nums">{player.ttr}</span>
              </button>
            ))}
          </div>
        </Field>
      </div>
      <SheetFooter className="flex-row">
        <Button disabled={save.isPending} onClick={() => save.mutate()}>
          {team ? "Speichern" : "Mannschaft anlegen"}
        </Button>
        {team && (
          <ConfirmButton
            variant="ghost"
            title={`${team.team.last_name} löschen?`}
            description="Die Mannschaft verschwindet aus der Spielklasse, mit allen ihren Mannschaftskämpfen. Die Spieler bleiben im Turnier."
            confirmLabel="Löschen"
            disabled={remove.isPending}
            onConfirm={() => remove.mutate()}
          >
            Löschen
          </ConfirmButton>
        )}
      </SheetFooter>
    </>
  );
}

function Bilanz({ balance }: { balance?: Balance }) {
  if (!balance) return null;
  return (
    <span className="text-xs text-muted-foreground tabular-nums" title="Bilanz: Einzel, Doppel">
      {balance.singles_won}:{balance.singles_lost}
      {balance.doubles_won + balance.doubles_lost > 0 && ` · D ${balance.doubles_won}:${balance.doubles_lost}`}
    </span>
  );
}
