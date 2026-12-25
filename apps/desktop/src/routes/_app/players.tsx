import { useMutation, useSuspenseQueries, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { FileDown, MoreHorizontal, Plus } from "lucide-react";
import { toast } from "sonner";
import { confirm } from "@/utils/confirm";
import { commands, type Participant_Serialize as Participant } from "@/bindings";
import { z } from "zod";
import { columnHelper } from "@/components/data-table/columns";
import { DataTable } from "@/components/data-table/DataTable";
import { PageHeader } from "@/components/layout/PageHeader";
import { OptionSelect } from "@/components/OptionSelect";
import { Button } from "@/components/ui/button";
import { MenuButton } from "@/components/ActionMenu";
import { useImportClickTt } from "@/features/players/hooks/useImportClickTt";
import { useImportCsv } from "@/features/players/hooks/useImportCsv";
import { useImportRoster } from "@/features/players/hooks/useImportRoster";
import { PlayerSheet } from "@/features/players/components/PlayerSheet";
import { usePlayerActions } from "@/features/players/hooks/usePlayerActions";
import { divisionsQuery, participantsQuery, playersQuery, individualPlayersQuery, tournamentQuery } from "@/queries";
import type { Player } from "@/types/db";

export const Route = createFileRoute("/_app/players")({
  staticData: { title: "Spieler" },
  validateSearch: z.object({
    q: z.string().optional(),
    division: z.union([z.number(), z.enum(["none", "single", "double", "mixed"])]).optional(),
    player: z.union([z.number(), z.literal("new")]).optional(),
  }),
  loader: async ({ context: { queryClient } }) => {
    const divisions = await queryClient.query(divisionsQuery);
    await Promise.all([
      queryClient.query(playersQuery),
      ...divisions.map((d) => queryClient.query(participantsQuery(d.id))),
    ]);
  },
  component: PlayersPage,
});

const kinds = { single: "Alle Einzel", double: "Alle Doppel", mixed: "Alle Mixed" };

const column = columnHelper<Player>();
const startNumberColumn = column.accessor((p) => p.start_number ?? undefined, {
  id: "start_number",
  header: "Nr.",
  meta: { className: "w-16" },
  cell: (info) => info.getValue() ?? <span className="text-muted-foreground">–</span>,
});
const columns = [
  column.accessor("last_name", {
    header: "Nachname",
    cell: (info) => <span className="font-medium">{info.getValue()}</span>,
  }),
  column.accessor("first_name", { header: "Vorname" }),
  column.accessor((p) => p.club ?? "", { id: "club", header: "Verein" }),
  column.accessor("birth_year", { header: "Jahrgang" }),
  column.accessor("ttr", { header: "TTR" }),
  column.accessor((p) => (p.gender === "woman" ? "w" : "m"), { id: "gender", header: "", meta: { className: "w-10" } }),
];

function PlayersPage() {
  const { q, division, player } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: tournament } = useSuspenseQuery(tournamentQuery);
  const { data: players } = useSuspenseQuery(individualPlayersQuery);
  const { data: divisions } = useSuspenseQuery(divisionsQuery);
  const registered = useSuspenseQueries({
    queries: divisions.map((d) => ({
      ...participantsQuery(d.id),
      select: (participants: Participant[]) =>
        new Set(participants.flatMap((p) => (p.partner ? [p.player.id, p.partner.id] : [p.player.id]))),
    })),
  }).map((query) => query.data);
  const ofKind = divisions.flatMap((d, index) => (d.division_type === division ? [registered[index]] : []));
  const inDivision =
    division === "none"
      ? (id: number) => registered.every((ids) => !ids.has(id))
      : division === "single" || division === "double" || division === "mixed"
        ? (id: number) => ofKind.some((ids) => ids.has(id))
        : division !== undefined
          ? (id: number) => !!registered[divisions.findIndex((d) => d.id === division)]?.has(id)
          : undefined;
  const numbered = players.some((p) => p.start_number !== null);
  const clicktt = useImportClickTt();
  const csv = useImportCsv();
  const roster = useImportRoster();
  const openPlayer = (id: number) => void navigate({ search: (s) => ({ ...s, player: id }) });
  const actionsOf = usePlayerActions(openPlayer);
  const numberStarts = useMutation({
    mutationFn: () => commands.assignStartNumbers(),
    onSuccess: (count) =>
      toast.success(count ? `${count} Startnummern vergeben` : "Alle Spieler haben schon eine Startnummer"),
  });
  const clearNumbers = useMutation({
    mutationFn: async () => {
      const count = players.filter((p) => p.start_number !== null).length;
      const ok = await confirm({
        title: "Startnummern entfernen?",
        description: `${count} Spieler verlieren ihre Startnummer. Vergibst du sie neu, können sich die Nummern ändern.`,
        confirmLabel: "Entfernen",
      });
      if (ok) await commands.clearStartNumbers();
      return ok;
    },
    onSuccess: (cleared) => cleared && toast.success("Startnummern entfernt"),
  });
  const visible = inDivision ? players.filter((p) => inDivision(p.id)) : players;
  const divisionOptions = {
    all: "Alle Spielklassen",
    ...Object.fromEntries(divisions.map((d) => [String(d.id), d.name])),
    ...Object.fromEntries(Object.entries(kinds).filter(([kind]) => divisions.some((d) => d.division_type === kind))),
    none: "Ohne Spielklasse",
  };

  return (
    <>
      <PageHeader title="Spieler" description={`${players.length} Spieler im Turnier`}>
        <MenuButton
          actions={[
            { label: "click-TT-Teilnehmerdatei …", onSelect: clicktt.run, disabled: clicktt.pending },
            { label: "CSV-Datei …", onSelect: () => csv.mutate(), disabled: csv.isPending },
            {
              label: "Spielerliste (nuLiga, click-TT) …",
              onSelect: () => roster.mutate(),
              disabled: roster.isPending,
            },
          ]}
        >
          <FileDown />
          Importieren
        </MenuButton>
        {clicktt.dialog}
        <MenuButton
          label="Weitere Aktionen"
          actions={[
            { label: "Startnummern vergeben", onSelect: () => numberStarts.mutate(), disabled: numberStarts.isPending },
            numbered && {
              label: "Startnummern entfernen",
              onSelect: () => clearNumbers.mutate(),
              disabled: clearNumbers.isPending,
              destructive: true,
            },
            tournament.sync_data && {
              label: "Aushang Live mit QR-Code",
              onSelect: () => commands.createWindow("/live-poster", "print-live", "Aushang Live"),
            },
            tournament.self_scoring && {
              label: "PIN-Zettel drucken",
              onSelect: () => commands.createWindow("/pins-print", "print-pins", "PIN-Zettel"),
            },
          ]}
        >
          <MoreHorizontal />
        </MenuButton>
        <Button onClick={() => navigate({ search: (s) => ({ ...s, player: "new" }) })}>
          <Plus />
          Neuer Spieler
        </Button>
      </PageHeader>
      <DataTable
        id="players"
        columns={numbered ? [startNumberColumn, ...columns] : columns}
        data={visible}
        searchText={(p) =>
          `${p.start_number ?? ""} ${p.first_name} ${p.last_name} ${p.club ?? ""} ${p.birth_year} ${p.ttr}`
        }
        getRowId={(p) => String(p.id)}
        search={q}
        onSearchChange={(value) => navigate({ search: (s) => ({ ...s, q: value || undefined }), replace: true })}
        toolbar={
          <OptionSelect
            options={divisionOptions}
            value={division === undefined ? "all" : String(division)}
            onValueChange={(value) =>
              navigate({
                search: (s) => ({
                  ...s,
                  division:
                    value === "all"
                      ? undefined
                      : Number.isNaN(Number(value))
                        ? (value as "none" | "single" | "double" | "mixed")
                        : Number(value),
                }),
                replace: true,
              })
            }
            aria-label="Spielklasse"
          />
        }
        emptyText="Noch keine Spieler"
        isRowSelected={(p) => p.id === player}
        rowActions={actionsOf}
        onRowClick={(p) => openPlayer(p.id)}
      />
      <PlayerSheet player={player} onClose={() => navigate({ search: (s) => ({ ...s, player: undefined }) })} />
    </>
  );
}
