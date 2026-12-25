import { Suspense, useState } from "react";
import { useMutation, useSuspenseQueries, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { commands, type RosterPlayer_Serialize as RosterPlayer } from "@/bindings";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useLastDefined } from "@/hooks/useLastDefined";
import { impactOf, impactText, involving } from "@/features/matches/lib/impact";
import {
  divisionsQuery,
  finishedMatchesQuery,
  openMatchesQuery,
  participantsQuery,
  playersQuery,
  tournamentQuery,
} from "@/queries";
import { confirm } from "@/utils/confirm";
import { PlayerForm } from "./PlayerForm";
import { RosterSearch } from "./RosterSearch";
import { formValuesOf } from "../lib/schema";

interface PlayerSheetProps {
  /** `"new"` to create, a player id to edit, undefined when closed. */
  player: number | "new" | undefined;
  onClose: () => void;
}

export function PlayerSheet({ player, onClose }: PlayerSheetProps) {
  const shown = useLastDefined(player);
  return (
    <Sheet open={player !== undefined} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{shown === "new" ? "Neuer Spieler" : "Spieler bearbeiten"}</SheetTitle>
          <SheetDescription>Stammdaten und Spielklassen</SheetDescription>
        </SheetHeader>
        <div className="px-4">
          <Suspense fallback={<Skeleton className="h-96" />}>
            {shown === "new" && <NewPlayer onSaved={onClose} />}
            {typeof shown === "number" && <EditPlayer key={shown} playerId={shown} onSaved={onClose} />}
          </Suspense>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function NewPlayer({ onSaved }: { onSaved: () => void }) {
  const [picked, setPicked] = useState<RosterPlayer>();
  const values = formValuesOf(undefined, []);
  return (
    <>
      <RosterSearch onPick={setPicked} />
      <PlayerForm
        key={picked?.id}
        defaultValues={
          picked
            ? {
                ...values,
                first_name: picked.first_name,
                last_name: picked.last_name,
                club: picked.club ?? "",
                birth_year: picked.birth_year ?? values.birth_year,
                ttr: picked.ttr ?? values.ttr,
                gender: picked.gender === "woman" ? "woman" : "men",
              }
            : values
        }
        submitLabel="Spieler anlegen"
        onSubmit={async ({ division_ids, ...player }) => {
          await commands.savePlayer(null, { ...player, club: player.club || null }, division_ids);
          toast.success("Spieler wurde erstellt");
          onSaved();
        }}
      />
    </>
  );
}

function EditPlayer({ playerId, onSaved }: { playerId: number; onSaved: () => void }) {
  const { data: tournament } = useSuspenseQuery(tournamentQuery);
  const { data: player } = useSuspenseQuery({
    ...playersQuery,
    select: (players) => players.find((p) => p.id === playerId),
  });
  const { data: divisions } = useSuspenseQuery(divisionsQuery);
  const divisionIds = useSuspenseQueries({
    queries: divisions.map((d) => ({
      ...participantsQuery(d.id),
      select: (participants: { player: { id: number }; partner: { id: number } | null }[]) =>
        participants.some((p) => p.player.id === playerId || p.partner?.id === playerId),
    })),
    combine: (results) => divisions.filter((_, index) => results[index].data).map((d) => d.id),
  });
  const [{ data: open }, { data: finished }] = useSuspenseQueries({
    queries: [openMatchesQuery, finishedMatchesQuery],
  });
  const matches = [...open, ...finished].filter(involving(playerId));
  const remove = useMutation({
    mutationFn: () => commands.deletePlayerById(playerId),
    onSuccess: () => {
      toast.success("Spieler wurde gelöscht");
      onSaved();
    },
  });
  if (!player) return null;

  return (
    <>
      {tournament.self_scoring && player.pin && (
        <p className="text-sm text-muted-foreground">
          PIN für die Ergebnismeldung: <span className="font-mono font-medium text-foreground">{player.pin}</span>
        </p>
      )}
      <PlayerForm
        defaultValues={formValuesOf(player, divisionIds)}
        fromClickTt={player.clicktt}
        submitLabel="Speichern"
        onSubmit={async ({ division_ids, ...values }) => {
          const left = divisions.filter((d) => divisionIds.includes(d.id) && !division_ids.includes(d.id));
          const impact = impactOf(matches.filter((m) => m.group && left.some((d) => d.id === m.match.division_id)));
          if (
            impact.matches > 0 &&
            !(await confirm({
              title: `Aus ${left.map((d) => d.name).join(", ")} abmelden?`,
              description: `Der Spieler verlässt dort seine Gruppe. ${impactText(impact)}`,
              confirmLabel: "Abmelden",
            }))
          )
            return;
          await commands.savePlayer(playerId, { ...values, club: values.club || null }, division_ids);
          toast.success("Spieler wurde aktualisiert");
          onSaved();
        }}
      />
      <SheetFooter className="px-0">
        <ConfirmButton
          title={`${player.first_name} ${player.last_name} löschen?`}
          description={`Der Spieler wird aus allen Spielklassen und Gruppen entfernt. ${impactText(impactOf(matches))}`}
          confirmLabel="Löschen"
          onConfirm={() => remove.mutate()}
        >
          Spieler löschen
        </ConfirmButton>
      </SheetFooter>
    </>
  );
}
