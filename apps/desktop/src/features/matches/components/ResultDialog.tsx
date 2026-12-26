import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { keepPreviousData, type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { commands, type Side } from "@/bindings";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useLastDefined } from "@/hooks/useLastDefined";
import { matchQuery, resultPreviewQuery } from "@/queries";
import type { MatchDetails } from "@/types/db";
import { cn } from "@/utils/cn";
import { playerName } from "@/utils/format";
import { notationOf, stageLabel } from "../lib/status";
import { TeamMatchForm } from "@/features/teams/components/TeamMatchForm";

interface ResultDialogProps {
  matchId: number | undefined;
  onClose: () => void;
}

export function ResultDialog({ matchId, onClose }: ResultDialogProps) {
  const queryClient = useQueryClient();
  const shownId = useLastDefined(matchId);
  const { data: match } = useQuery({
    ...matchQuery(shownId ?? 0),
    enabled: shownId !== undefined,
    initialData: () => (shownId === undefined ? undefined : cachedMatch(queryClient, shownId)),
  });
  return (
    <Dialog open={matchId !== undefined} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={cn(match?.division?.team_system ? "sm:max-w-3xl" : "sm:max-w-lg")}>
        {match &&
          match.match.id === shownId &&
          (match.division?.team_system ? (
            <TeamMatchForm key={pairingOf(match)} match={match} onDone={onClose} />
          ) : (
            <ResultForm key={pairingOf(match)} match={match} onSaved={onClose} />
          ))}
      </DialogContent>
    </Dialog>
  );
}

/** A swap in the KO bracket changes who plays: sets typed for the old pairing are not for the new one. */
const pairingOf = ({ match }: MatchDetails) => `${match.id}-${match.player1}-${match.player2}`;

/** The page that opens the dialog has the match in some list already; start from it instead of an empty dialog. */
function cachedMatch(queryClient: QueryClient, id: number): MatchDetails | undefined {
  for (const [, data] of queryClient.getQueriesData<unknown>({})) {
    if (!Array.isArray(data)) continue;
    const hit = data.find((item: Partial<MatchDetails> | null) => item?.match?.id === id);
    if (hit) return hit;
  }
}

/** Sets a match can last, so the score boxes have their final count before the preview arrives. */
function maxSetsOf(match: MatchDetails) {
  const winSets =
    match.division?.win_sets === 34 ? (match.match.match_type === "ko" ? 4 : 3) : (match.division?.win_sets ?? 3);
  return winSets * 2 - 1;
}

function ResultForm({ match, onSaved }: { match: MatchDetails; onSaved: () => void }) {
  const queryClient = useQueryClient();
  const [input, setInput] = useState(() => notationOf(match));
  const [submitted, setSubmitted] = useState(false);
  const { data: preview } = useQuery({
    ...resultPreviewQuery(match.match.id, input),
    placeholderData: keepPreviousData,
  });
  const save = useMutation({
    mutationFn: async () => {
      const checked = await queryClient.query(resultPreviewQuery(match.match.id, input));
      if (checked.error || !checked.winner) return false;
      await commands.enterResult(match.match.id, input);
      return true;
    },
    onSuccess: (saved) => {
      if (!saved) return;
      onSaved();
      void offerKoDraw();
    },
  });
  const navigate = useNavigate();
  /** The last group match of a class was just entered: offer the KO draw. */
  const offerKoDraw = async () => {
    const divisionId = match.match.division_id;
    if (!match.group || divisionId === null) return;
    const [division, ko] = await Promise.all([
      commands.getDivisionById(divisionId),
      commands.getKoMatchesByDivisionId(divisionId),
    ]);
    if (division?.phase !== "ko" || ko.length > 0) return;
    toast.success(`Gruppenphase ${division.name} beendet`, {
      duration: Infinity,
      action: {
        label: "KO auslosen",
        onClick: () => navigate({ to: "/divisions/$divisionId/ko", params: { divisionId } }),
      },
    });
  };
  const walkover = useMutation({
    mutationFn: (winner: Side) => commands.enterWalkover(match.match.id, winner),
    onSuccess: () => {
      onSaved();
      void offerKoDraw();
    },
  });
  const nameOf = (side: Side) => playerName(match[side], match[side === "player1" ? "partner1" : "partner2"]);
  const error =
    preview?.error ??
    (submitted && !save.isPending && !preview?.winner ? "Noch kein Sieger – es fehlen Sätze" : undefined);
  const scores = (side: "player1" | "player2") =>
    Array.from({ length: preview?.max_sets ?? maxSetsOf(match) }, (_, index) => preview?.sets[index]?.[side]);

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        setSubmitted(true);
        if (input.trim()) save.mutate();
      }}
    >
      <DialogHeader>
        <DialogTitle>Ergebnis eingeben</DialogTitle>
        <DialogDescription>
          {match.division?.name} · {stageLabel(match)} · Spiel {match.match.id}
        </DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2">
        {(["player1", "player2"] as const).map((side) => (
          <ScoreRow key={side} name={nameOf(side)} scores={scores(side)} winner={preview?.winner === side} />
        ))}
      </div>
      <Field data-invalid={!!error || undefined}>
        <FieldLabel htmlFor="result-input">Sätze</FieldLabel>
        <Input
          id="result-input"
          autoFocus
          autoComplete="off"
          value={input}
          aria-invalid={!!error || undefined}
          onChange={(event) => setInput(event.target.value)}
          placeholder="z. B. 4 -5 9 8 oder 4,-5,9,8"
        />
        <FieldDescription>
          Punkte des Verlierers je Satz, negativ wenn Spieler 2 gewinnt; mit Leerzeichen oder Komma trennen, auch 11:9
          geht. Enter speichert.
        </FieldDescription>
        {error && <FieldError>{error}</FieldError>}
      </Field>
      <DialogFooter className="sm:justify-between">
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button type="button" variant="ghost" disabled={walkover.isPending} />}>
            Kampflos (w.o.)
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {(["player1", "player2"] as const).map((side) => (
              <DropdownMenuItem key={side} onClick={() => walkover.mutate(side)}>
                {nameOf(side)} gewinnt kampflos
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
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
