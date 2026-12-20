import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { LayoutGrid } from "lucide-react";
import { commands } from "@/bindings";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { calculateGroupSizes } from "@/utils/tournament";

/** Shown before a Spielklasse has groups: choose how many and how many qualify. */
export function GroupSetup({ divisionId, players }: { divisionId: number; players: number }) {
  const [groups, setGroups] = useState(() => Math.max(1, Math.round(players / 4)));
  const [qualifying, setQualifying] = useState(2);
  const setup = useMutation({ mutationFn: () => commands.setupGroups(divisionId, groups, qualifying) });

  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <LayoutGrid />
        </EmptyMedia>
        <EmptyTitle>Noch keine Gruppen</EmptyTitle>
        <EmptyDescription>
          {players} Teilnehmer · {calculateGroupSizes(players, groups)}
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <div className="flex items-end gap-3">
          <Field>
            <FieldLabel htmlFor="group-count">Gruppen</FieldLabel>
            <Input
              id="group-count"
              type="number"
              min={1}
              className="w-24"
              value={groups}
              onChange={(event) => setGroups(Math.max(1, Number(event.target.value)))}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="qualifying">Weiter pro Gruppe</FieldLabel>
            <Input
              id="qualifying"
              type="number"
              min={1}
              className="w-24"
              value={qualifying}
              onChange={(event) => setQualifying(Math.max(1, Number(event.target.value)))}
            />
          </Field>
          <Button onClick={() => setup.mutate()} disabled={setup.isPending}>
            Gruppen erstellen
          </Button>
        </div>
      </EmptyContent>
    </Empty>
  );
}
