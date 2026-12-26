import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Grid3x3, ListTree, Shuffle, ZoomIn, ZoomOut } from "lucide-react";
import { z } from "zod";
import { commands } from "@/bindings";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";
import { GroupMatrix } from "@/features/groups/components/GroupMatrix";
import { GroupSetup } from "@/features/groups/components/GroupSetup";
import { GroupsBoard } from "@/features/groups/components/GroupsBoard";
import { groupSizeOrder, groupSizes } from "@/features/groups/lib/sizes";
import { impactOf, impactText } from "@/features/matches/lib/impact";
import {
  divisionMatchesQuery,
  divisionQuery,
  groupsQuery,
  participantsQuery,
  playersWithoutGroupQuery,
  standingsQuery,
} from "@/queries";
import { confirm } from "@/utils/confirm";

export const Route = createFileRoute("/_app/divisions/$divisionId/groups")({
  staticData: { title: "Gruppen" },
  validateSearch: z.object({ size: z.enum(["s", "m", "l"]).optional(), matrix: z.boolean().optional() }),
  loader: async ({ context: { queryClient }, params: { divisionId } }) => {
    const [groups] = await Promise.all([
      queryClient.query(groupsQuery(divisionId)),
      queryClient.query(playersWithoutGroupQuery(divisionId)),
      queryClient.query(divisionMatchesQuery(divisionId)),
    ]);
    await Promise.all(groups.map((group) => queryClient.query(standingsQuery(group.id))));
  },
  component: GroupsPage,
});

function GroupsPage() {
  const { divisionId } = Route.useParams();
  const { size = "m", matrix = false } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const zoom = (step: number) => {
    const next = groupSizeOrder[groupSizeOrder.indexOf(size) + step];
    if (next) void navigate({ search: (s) => ({ ...s, size: next === "m" ? undefined : next }), replace: true });
  };
  const { data: division } = useSuspenseQuery(divisionQuery(divisionId));
  const { data: groups } = useSuspenseQuery(groupsQuery(divisionId));
  const { data: participants } = useSuspenseQuery(participantsQuery(divisionId));
  const { data: groupMatches } = useSuspenseQuery({
    ...divisionMatchesQuery(divisionId),
    select: (matches) => matches.filter((m) => m.group),
  });
  const impact = impactText(impactOf(groupMatches));
  const draw = useMutation({
    mutationFn: async () => {
      const redraw =
        groupMatches.length > 0 &&
        (await confirm({
          title: "Gruppen neu auslosen?",
          description: `Alle Spieler werden neu verteilt. ${impact}`,
          confirmLabel: "Neu auslosen",
        }));
      if (groupMatches.length === 0 || redraw) await commands.drawGroups(divisionId);
    },
  });
  const clear = useMutation({ mutationFn: () => commands.clearGroups(divisionId) });
  const remove = useMutation({ mutationFn: () => commands.deleteGroups(divisionId) });
  const followUp = useMutation({
    mutationFn: (consolation: boolean) => commands.createFollowUpDivision(divisionId, consolation),
    onSuccess: (id) => navigate({ to: "/divisions/$divisionId/players", params: { divisionId: id } }),
  });

  if (groups.length === 0) return <GroupSetup divisionId={divisionId} players={participants.length} />;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant={groupMatches.length > 0 ? "outline" : "default"}
          onClick={() => draw.mutate()}
          disabled={draw.isPending}
        >
          <Shuffle />
          {groupMatches.length > 0 ? "Neu auslosen" : "Auslosen"}
        </Button>
        <ConfirmButton
          variant="outline"
          title="Alle Spieler aus den Gruppen nehmen?"
          description={`Die Gruppen bleiben, alle Spieler werden herausgenommen. ${impact}`}
          confirmLabel="Gruppen leeren"
          onConfirm={() => clear.mutate()}
        >
          Gruppen leeren
        </ConfirmButton>
        <ConfirmButton
          title="Gruppen löschen?"
          description={`Alle Gruppen dieser Klasse verschwinden. ${impact}`}
          confirmLabel="Gruppen löschen"
          onConfirm={() => remove.mutate()}
        >
          Gruppen löschen
        </ConfirmButton>
        {division.phase === "ko" && (
          <>
            <Button variant="outline" disabled={followUp.isPending} onClick={() => followUp.mutate(false)}>
              <ListTree />
              Endrunde als Spielklasse
            </Button>
            <Button variant="outline" disabled={followUp.isPending} onClick={() => followUp.mutate(true)}>
              Trostrunde als Spielklasse
            </Button>
          </>
        )}
        <div className="ml-auto flex items-center">
          <Toggle
            variant="outline"
            className="mr-2"
            pressed={matrix}
            onPressedChange={(on) => navigate({ search: (s) => ({ ...s, matrix: on || undefined }), replace: true })}
          >
            <Grid3x3 />
            Kreuztabelle
          </Toggle>
          <Button variant="ghost" size="icon-sm" aria-label="Kleiner" onClick={() => zoom(-1)} disabled={size === "s"}>
            <ZoomOut />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label="Größer" onClick={() => zoom(1)} disabled={size === "l"}>
            <ZoomIn />
          </Button>
        </div>
      </div>
      {matrix ? (
        <div
          className="grid gap-x-10 gap-y-8"
          style={{ gridTemplateColumns: `repeat(auto-fill, minmax(min(${groupSizes[size].matrix}, 100%), 1fr))` }}
        >
          {groups.map((group) => (
            <GroupMatrix key={group.id} group={group} qualifying={division.qualifying_places ?? 0} size={size} />
          ))}
        </div>
      ) : (
        <GroupsBoard divisionId={divisionId} groups={groups} qualifying={division.qualifying_places ?? 0} size={size} />
      )}
    </div>
  );
}
