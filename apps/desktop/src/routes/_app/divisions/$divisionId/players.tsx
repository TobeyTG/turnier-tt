import { useState } from "react";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate, useParams } from "@tanstack/react-router";
import { z } from "zod";
import { commands, type Participant_Serialize as Participant } from "@/bindings";
import { columnHelper } from "@/components/data-table/columns";
import { DataTable } from "@/components/data-table/DataTable";
import { ConfirmButton } from "@/components/ConfirmButton";
import { OptionSelect } from "@/components/OptionSelect";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Toggle } from "@/components/ui/toggle";
import { EyeOff } from "lucide-react";
import { PartnerCell } from "@/features/doubles/components/PartnerCell";
import { AddPlayersDialog } from "@/features/players/components/AddPlayersDialog";
import { useParticipantActions } from "@/features/players/hooks/useParticipantActions";
import { TeamSheet } from "@/features/teams/components/TeamSheet";
import { useTeamActions } from "@/features/teams/hooks/useTeamActions";
import { divisionQuery, participantsQuery, playersQuery, teamBalancesQuery, teamsQuery } from "@/queries";
import { Plus } from "lucide-react";
import { playerName } from "@/utils/format";

export const Route = createFileRoute("/_app/divisions/$divisionId/players")({
  staticData: { title: "Teilnehmer" },
  validateSearch: z.object({ q: z.string().optional(), hideClubs: z.boolean().optional() }),
  loader: async ({ context: { queryClient }, params: { divisionId } }) => {
    const division = await queryClient.query(divisionQuery(divisionId));
    await Promise.all([
      queryClient.query(teamsQuery(divisionId)),
      queryClient.query(playersQuery),
      // The backend refuses balances for a class without team matches.
      division.division_type === "team" && queryClient.query(teamBalancesQuery(divisionId)),
    ]);
  },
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

function DirectKoSwitch({ divisionId, participant }: { divisionId: number; participant: Participant }) {
  const toggle = useMutation({
    mutationFn: () => commands.setDirectKo(divisionId, participant.player.id, !participant.direct_ko),
  });
  return (
    <Switch
      checked={participant.direct_ko}
      onCheckedChange={() => toggle.mutate()}
      aria-label={`${playerName(participant.player, participant.partner)} direkt ins KO`}
    />
  );
}

/** Directly qualified players skip the group draw and enter the KO as top seeds. */
const directKoColumn = (divisionId: number) =>
  column.display({
    id: "directKo",
    header: "Direkt ins KO",
    cell: (info) => <DirectKoSwitch divisionId={divisionId} participant={info.row.original} />,
  });

function WithdrawCell({ divisionId, participant }: { divisionId: number; participant: Participant }) {
  const withdraw = useMutation({ mutationFn: () => commands.withdrawPlayer(divisionId, participant.player.id) });
  if (participant.withdrawn) return <Badge variant="outline">zurückgezogen</Badge>;
  const name = playerName(participant.player, participant.partner);
  return (
    <ConfirmButton
      variant="ghost"
      title={`${name} zurückziehen?`}
      description="Alle offenen und noch folgenden Spiele gehen kampflos an die Gegner. Das lässt sich nicht rückgängig machen."
      confirmLabel="Zurückziehen"
      disabled={withdraw.isPending}
      onConfirm={() => withdraw.mutate()}
    >
      Zurückziehen
    </ConfirmButton>
  );
}

const withdrawColumn = (divisionId: number) =>
  column.display({
    id: "withdraw",
    header: "",
    meta: { className: "w-32 text-right" },
    cell: (info) => <WithdrawCell divisionId={divisionId} participant={info.row.original} />,
  });

const column = columnHelper<Participant>();
const baseColumns = [
  column.accessor("set_position", {
    header: "Setzplatz",
    meta: { className: "w-24" },
    cell: (info) => info.getValue() ?? <span className="text-muted-foreground">–</span>,
  }),
  column.accessor((p) => (p.partner ? `${playerName(p.player)} / ${playerName(p.partner)}` : playerName(p.player)), {
    id: "name",
    header: "Name",
  }),
  column.accessor(
    (p) =>
      p.partner && p.partner.club !== p.player.club
        ? `${p.player.club ?? "–"} / ${p.partner.club ?? "–"}`
        : (p.player.club ?? ""),
    { id: "club", header: "Verein" },
  ),
  column.accessor((p) => p.player.ttr + (p.partner?.ttr ?? 0), { id: "ttr", header: "TTR" }),
  column.accessor("is_present", {
    header: "Anwesend",
    cell: (info) => <PresentSwitch participant={info.row.original} />,
  }),
];

const partnerColumn = (divisionId: number, candidates: Participant[], mixed: boolean) =>
  column.display({
    id: "partner",
    header: "Doppel",
    cell: (info) => (
      <PartnerCell divisionId={divisionId} participant={info.row.original} candidates={candidates} mixed={mixed} />
    ),
  });

function Participants() {
  const { divisionId } = Route.useParams();
  const { q, hideClubs } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: participants } = useSuspenseQuery(participantsQuery(divisionId));
  const { data: division } = useSuspenseQuery(divisionQuery(divisionId));
  const doubles = division.division_type === "double" || division.division_type === "mixed";
  const unpaired = doubles ? participants.filter((p) => !p.partner) : [];
  const columns = [
    ...baseColumns.filter((c) => !(hideClubs && c.id === "club")),
    ...(doubles ? [partnerColumn(divisionId, unpaired, division.division_type === "mixed")] : []),
    ...(division.system === "groups_ko" ? [directKoColumn(divisionId)] : []),
    withdrawColumn(divisionId),
  ];
  const isTeam = division.division_type === "team";
  const { data: teams } = useSuspenseQuery({ ...teamsQuery(divisionId), select: (t) => (isTeam ? t : []) });
  const [editing, setEditing] = useState<number | "new">();
  const membersColumn = column.display({
    id: "members",
    header: "Spieler",
    cell: (info) =>
      teams
        .find((t) => t.team.id === info.row.original.player.id)
        ?.members.map((p) => p.last_name)
        .join(", "),
  });
  if (isTeam) columns.splice(2, 0, membersColumn);
  const teamActions = useTeamActions(setEditing);
  const participantActions = useParticipantActions(division);
  const [seedCount, setSeedCount] = useState<keyof typeof seedCounts>("4");
  const seed = useMutation({ mutationFn: () => commands.setBestPlayers(divisionId, Number(seedCount)) });

  return (
    <>
      <DataTable
        id="division-players"
        columns={columns}
        data={participants}
        searchText={(p) =>
          [p.player, p.partner].map((x) => (x ? `${x.first_name} ${x.last_name} ${x.club ?? ""}` : "")).join(" ")
        }
        getRowId={(p) => String(p.player.id)}
        search={q}
        onSearchChange={(value) => navigate({ search: (s) => ({ ...s, q: value || undefined }), replace: true })}
        emptyText={
          isTeam
            ? "Noch keine Mannschaften – über „Neue Mannschaft“ anlegen"
            : "Noch keine Teilnehmer – über „Spieler hinzufügen“ melden"
        }
        rowActions={isTeam ? teamActions : participantActions}
        onRowClick={isTeam ? (p) => setEditing(p.player.id) : undefined}
        toolbar={
          <div className="ml-auto flex items-center gap-2">
            {unpaired.length > 0 && <Badge variant="outline">{unpaired.length} ohne Partner</Badge>}
            <Toggle
              variant="outline"
              pressed={!!hideClubs}
              onPressedChange={(pressed) =>
                navigate({ search: (s) => ({ ...s, hideClubs: pressed || undefined }), replace: true })
              }
            >
              <EyeOff />
              Vereine ausblenden
            </Toggle>
            <OptionSelect
              options={seedCounts}
              value={seedCount}
              onValueChange={setSeedCount}
              aria-label="Anzahl Setzplätze"
            />
            <Button variant="outline" onClick={() => seed.mutate()} disabled={seed.isPending}>
              Nach TTR setzen
            </Button>
            {isTeam ? (
              <Button onClick={() => setEditing("new")}>
                <Plus />
                Neue Mannschaft
              </Button>
            ) : (
              <AddPlayersDialog divisionId={divisionId} divisionName={division.name} />
            )}
          </div>
        }
      />
      {isTeam && (
        <TeamSheet
          divisionId={divisionId}
          team={editing === "new" ? "new" : teams.find((t) => t.team.id === editing)}
          onClose={() => setEditing(undefined)}
        />
      )}
    </>
  );
}
