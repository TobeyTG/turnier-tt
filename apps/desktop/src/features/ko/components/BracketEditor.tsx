import { useState, type ReactNode } from "react";
import { useDraggable, useDroppable, type DragEndEvent } from "@dnd-kit/core";
import { useMutation, useSuspenseQueries } from "@tanstack/react-query";
import { GripVertical, Lock } from "lucide-react";
import { toast } from "sonner";
import { commands, type KoEntrant_Serialize as KoEntrant, type KoSlot } from "@/bindings";
import { DragArea } from "@/components/DragArea";
import { DragCard } from "@/components/DragCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { koEditingQuery, koEntrantsQuery, koMatchesQuery, openMatchesQuery } from "@/queries";
import type { MatchDetails } from "@/types/db";
import { cn } from "@/utils/cn";
import { dragUnderPointer } from "@/utils/dragUnderPointer";
import { playerName } from "@/utils/format";
import { useGroupPlaces } from "../hooks/useGroupPlaces";
import { pairingNotes } from "../lib/notes";
import { droppedSlot, poolId, slotId } from "../lib/slotIds";
import { Bracket } from "./Bracket";
import { KoEntrants } from "./KoEntrants";

/** The bracket with a first round whose players can be dragged onto each other's place. */
export function BracketEditor({ divisionId }: { divisionId: number }) {
  const [dragged, setDragged] = useState<string>();
  const places = useGroupPlaces(divisionId);
  const [{ data: ko }, { data: editing }, { data: entrants }, { data: open }] = useSuspenseQueries({
    queries: [koMatchesQuery(divisionId), koEditingQuery(divisionId), koEntrantsQuery(divisionId), openMatchesQuery],
  });
  const place = useMutation({
    mutationFn: async ({ playerId, target }: { playerId: number; target: KoSlot | null }) => {
      await commands.placeKoPlayer(divisionId, playerId, target);
      if (editing.setting && !(await commands.getKoEditing(divisionId)).setting)
        toast.success("Alle Spieler sind gesetzt, die KO-Spiele stehen in der Warteschlange");
    },
  });
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setDragged(undefined);
    const target = droppedSlot(over?.id);
    if (target !== undefined) place.mutate({ playerId: Number(active.id), target });
  };
  const groups = new Map(entrants.map((e) => [e.player.id, e.group]));

  return (
    <DragArea
      modifiers={[dragUnderPointer]}
      onDragStart={({ active }) => setDragged(active.data.current?.label)}
      onDragEnd={onDragEnd}
      onDragCancel={() => setDragged(undefined)}
    >
      <div className="min-w-0 flex-1">
        <Bracket
          divisionId={divisionId}
          renderFirst={(match) => (
            <EditableMatch
              match={match}
              places={places}
              locked={editing.locked.includes(match.match.id)}
              setting={editing.setting}
              qualified={groups}
              notes={pairingNotes(match, groups, open)}
            />
          )}
        />
      </div>
      {editing.setting ? (
        <Pool
          entrants={entrants}
          ko={ko}
          pending={place.isPending}
          onFinish={(playerId, target) => place.mutate({ playerId, target })}
        />
      ) : (
        <KoEntrants divisionId={divisionId} />
      )}
      <DragCard label={dragged} />
    </DragArea>
  );
}

type EditableMatchProps = {
  match: MatchDetails;
  places: ReadonlyMap<number, string>;
  locked: boolean;
  setting: boolean;
  qualified: ReadonlyMap<number, unknown>;
  notes: string[];
};

function EditableMatch({ match, places, locked, setting, qualified, notes }: EditableMatchProps) {
  return (
    <div
      data-testid={`edit-${match.match.id}`}
      title={locked ? "Läuft oder ist gespielt, hier lässt sich nicht mehr tauschen" : undefined}
      className={cn("rounded-xl border bg-card text-sm shadow-xs", locked && "opacity-60")}
    >
      {!locked && notes.length > 0 && (
        <span className="absolute bottom-full left-1 text-xs font-medium text-amber-600 dark:text-amber-500">
          {notes.join(", ")}
        </span>
      )}
      {(["player1", "player2"] as const).map((side) => {
        const player = match[side];
        return (
          <Slot
            key={side}
            id={slotId(match.match.id, side)}
            label={
              player
                ? `Platz von ${playerName(player)}`
                : `${setting ? "Freier Platz" : "Freilos"} ${side === "player1" ? "oben" : "unten"} in Spiel ${match.match.id}`
            }
            first={side === "player1"}
            locked={locked}
          >
            {player ? (
              <Draggable
                id={player.id}
                label={playerName(player, match[side === "player1" ? "partner1" : "partner2"])}
                place={places.get(player.id)}
                disabled={locked}
                stray={setting && !qualified.has(player.id)}
              />
            ) : (
              <span className="px-3 text-muted-foreground">{setting ? "frei" : "Freilos"}</span>
            )}
          </Slot>
        );
      })}
    </div>
  );
}

type SlotProps = { id: string; label: string; first: boolean; locked: boolean; children: ReactNode };

function Slot({ id, label, first, locked, children }: SlotProps) {
  const { setNodeRef, isOver } = useDroppable({ id, data: { label }, disabled: locked });
  return (
    <div
      ref={setNodeRef}
      data-testid={id}
      className={cn(
        "py-1.5",
        first ? "rounded-t-xl border-b" : "rounded-b-xl",
        isOver && "bg-primary/15 ring-2 ring-primary ring-inset",
      )}
    >
      {children}
    </div>
  );
}

type DraggableProps = {
  id: number;
  label: string;
  place?: string;
  disabled?: boolean;
  /** In the bracket, but no longer among the qualifiers. */
  stray?: boolean;
};

function Draggable({ id, label, place, disabled = false, stray = false }: DraggableProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id, data: { label }, disabled });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      title={stray ? "Nicht mehr qualifiziert, bitte aus dem Baum ziehen" : undefined}
      className={cn(
        "flex touch-none items-center gap-2 px-3 select-none",
        !disabled && "cursor-grab active:cursor-grabbing",
        isDragging && "opacity-30",
        stray && "text-destructive",
      )}
    >
      {place && <span className="text-xs text-muted-foreground tabular-nums">{place}</span>}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {disabled ? (
        <Lock className="size-3.5 shrink-0 text-muted-foreground" />
      ) : (
        <GripVertical className="size-3.5 shrink-0 text-muted-foreground" />
      )}
    </div>
  );
}

type PoolProps = {
  entrants: KoEntrant[];
  ko: MatchDetails[];
  pending: boolean;
  onFinish: (playerId: number, target: KoSlot) => void;
};

/** Who still has to be put into the empty bracket. */
function Pool({ entrants, ko, pending, onFinish }: PoolProps) {
  const { setNodeRef, isOver } = useDroppable({ id: poolId, data: { label: "Noch zu setzen" } });
  const placed = new Map<number, KoSlot>();
  for (const { match, player1, player2 } of ko) {
    if (player1) placed.set(player1.id, { match_id: match.id, side: "player1" });
    if (player2) placed.set(player2.id, { match_id: match.id, side: "player2" });
  }
  const missing = entrants.filter((e) => !placed.has(e.player.id));
  const [someone] = placed;
  return (
    <Card
      ref={setNodeRef}
      data-testid={poolId}
      className={cn(
        "sticky top-4 max-h-[calc(100vh-2rem)] w-72 shrink-0 self-start overflow-y-auto",
        isOver && "ring-2 ring-primary",
      )}
    >
      <CardHeader>
        <CardTitle>Noch zu setzen</CardTitle>
        <CardDescription>
          {missing.length > 0
            ? `${missing.length} von ${entrants.length}. Zieh jeden Spieler auf einen freien Platz.`
            : "Alle sind im Baum, aber ein Spiel ist noch ganz leer oder jemand ist nicht mehr qualifiziert."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-1.5 text-sm">
        {missing.map(({ player, partner, group, place }) => (
          <div key={player.id} data-testid={`pool-${player.id}`} className="rounded-md border py-1.5">
            <Draggable
              id={player.id}
              label={playerName(player, partner)}
              place={group ? `${group}${place}` : `#${place}`}
            />
          </div>
        ))}
        {missing.length === 0 && someone && (
          // The list can also get empty because somebody left the class.
          <Button variant="outline" disabled={pending} onClick={() => onFinish(...someone)}>
            Erneut prüfen
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
