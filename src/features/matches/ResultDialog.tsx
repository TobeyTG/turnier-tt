import { useState } from "react";
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { commands } from "@/bindings";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useLastDefined } from "@/hooks/useLastDefined";
import { matchQuery, resultPreviewQuery } from "@/queries";
import type { MatchDetails } from "@/types/db";
import { cn } from "@/utils/cn";
import { notationOf } from "./status";

interface ResultDialogProps {
  matchId: number | undefined;
  onClose: () => void;
}

/** Enter or correct a result in click-TT notation; open it by putting `?match=<id>` in the URL. */
export function ResultDialog({ matchId, onClose }: ResultDialogProps) {
  const shownId = useLastDefined(matchId);
  const { data: match } = useQuery({ ...matchQuery(shownId ?? 0), enabled: shownId !== undefined });
  return (
    <Dialog open={matchId !== undefined} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        {match && match.match.id === shownId && <ResultForm key={match.match.id} match={match} onSaved={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function ResultForm({ match, onSaved }: { match: MatchDetails; onSaved: () => void }) {
  const [input, setInput] = useState(() => notationOf(match));
  const { data: preview } = useQuery({
    ...resultPreviewQuery(match.match.id, input),
    placeholderData: keepPreviousData,
  });
  const save = useMutation({
    mutationFn: () => commands.enterResult(match.match.id, input),
    onSuccess: onSaved,
  });
  const scores = (side: "player1" | "player2") =>
    Array.from({ length: preview?.max_sets ?? 5 }, (_, index) => preview?.sets[index]?.[side]);

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <DialogHeader>
        <DialogTitle>Ergebnis eingeben</DialogTitle>
        <DialogDescription>
          {match.division?.name} · {match.group ? `Gruppe ${match.group.name}` : "KO"} · Spiel {match.match.id}
        </DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2">
        {(["player1", "player2"] as const).map((side) => (
          <ScoreRow
            key={side}
            name={`${match[side]?.first_name ?? ""} ${match[side]?.last_name ?? ""}`}
            scores={scores(side)}
            winner={preview?.winner === side}
          />
        ))}
      </div>
      <Field data-invalid={!!preview?.error || undefined}>
        <FieldLabel htmlFor="result-input">Sätze</FieldLabel>
        <Input
          id="result-input"
          autoFocus
          autoComplete="off"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="z. B. 4 -5 9 8"
        />
        <FieldDescription>
          Punkte des Verlierers je Satz, negativ wenn Spieler 2 gewinnt. Enter speichert.
        </FieldDescription>
        {preview?.error && <FieldError>{preview.error}</FieldError>}
      </Field>
      <DialogFooter>
        <Button type="submit" disabled={save.isPending}>
          {match.match.done ? "Ergebnis ändern" : "Speichern"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function ScoreRow({ name, scores, winner }: { name: string; scores: (number | undefined)[]; winner: boolean }) {
  return (
    <>
      <span className={cn("truncate font-medium", winner && "text-primary")}>{name}</span>
      <div className="flex gap-1.5">
        {scores.map((score, index) => (
          <span
            key={index}
            className={cn(
              "flex size-9 items-center justify-center rounded-lg border tabular-nums",
              score === undefined && "text-muted-foreground",
            )}
          >
            {score ?? "–"}
          </span>
        ))}
      </div>
    </>
  );
}
