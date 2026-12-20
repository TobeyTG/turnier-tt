import { useState } from "react";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate, useParams } from "@tanstack/react-router";
import { z } from "zod";
import { commands, type Participant_Serialize as Participant } from "@/bindings";
import { columnHelper } from "@/components/data-table/columns";
import { DataTable } from "@/components/data-table/DataTable";
import { OptionSelect } from "@/components/OptionSelect";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { participantsQuery } from "@/queries";

export const Route = createFileRoute("/_app/divisions/$divisionId/players")({
  staticData: { title: "Teilnehmer" },
  validateSearch: z.object({ q: z.string().optional() }),
  component: Participants,
});

const seedCounts = {
  "2": "2 setzen",
  "4": "4 setzen",
  "8": "8 setzen",
  "16": "16 setzen",
  "-1": "Alle setzen",
} as const;

function PresentSwitch({ participant }: { participant: Participant }) {
  const { divisionId } = useParams({ from: "/_app/divisions/$divisionId" });
  const toggle = useMutation({
    mutationFn: () =>
      commands.updatePlayerDivision(
        participant.player.id,
        divisionId,
        !participant.is_present,
        participant.set_position,
      ),
  });
  return <Switch checked={participant.is_present} onCheckedChange={() => toggle.mutate()} aria-label="Anwesend" />;
}

const column = columnHelper<Participant>();
const columns = [
  column.accessor("set_position", {
    header: "Setzplatz",
    meta: { className: "w-24" },
    cell: (info) => info.getValue() ?? <span className="text-muted-foreground">–</span>,
  }),
  column.accessor((p) => `${p.player.last_name}, ${p.player.first_name}`, { id: "name", header: "Name" }),
  column.accessor((p) => p.player.club ?? "", { id: "club", header: "Verein" }),
  column.accessor((p) => p.player.ttr, { id: "ttr", header: "TTR" }),
  column.accessor("is_present", {
    header: "Anwesend",
    cell: (info) => <PresentSwitch participant={info.row.original} />,
  }),
];

function Participants() {
  const { divisionId } = Route.useParams();
  const { q } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: participants } = useSuspenseQuery(participantsQuery(divisionId));
  const [seedCount, setSeedCount] = useState<keyof typeof seedCounts>("4");
  const seed = useMutation({ mutationFn: () => commands.setBestPlayers(divisionId, Number(seedCount)) });

  return (
    <DataTable
      columns={columns}
      data={participants}
      searchText={(p) => `${p.player.first_name} ${p.player.last_name} ${p.player.club ?? ""} ${p.player.ttr}`}
      getRowId={(p) => String(p.player.id)}
      search={q}
      onSearchChange={(value) => navigate({ search: { q: value || undefined }, replace: true })}
      emptyText="Noch keine Teilnehmer – Spieler unter „Spieler“ dieser Klasse zuordnen"
      toolbar={
        <div className="ml-auto flex items-center gap-2">
          <OptionSelect
            options={seedCounts}
            value={seedCount}
            onValueChange={setSeedCount}
            aria-label="Anzahl Setzplätze"
          />
          <Button variant="outline" onClick={() => seed.mutate()} disabled={seed.isPending}>
            Nach TTR setzen
          </Button>
        </div>
      }
    />
  );
}
