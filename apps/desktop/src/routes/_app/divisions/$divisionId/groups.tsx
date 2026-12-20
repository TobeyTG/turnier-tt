import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ListTree, Shuffle, ZoomIn, ZoomOut } from "lucide-react";
import { z } from "zod";
import { commands } from "@/bindings";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Button } from "@/components/ui/button";
import { GroupSetup } from "@/features/groups/GroupSetup";
import { GroupsBoard } from "@/features/groups/GroupsBoard";
import { groupSizeOrder } from "@/features/groups/sizes";
import { divisionQuery, groupsQuery, participantsQuery, playersWithoutGroupQuery, standingsQuery } from "@/queries";

export const Route = createFileRoute("/_app/divisions/$divisionId/groups")({
  staticData: { title: "Gruppen" },
  validateSearch: z.object({ size: z.enum(["s", "m", "l"]).optional() }),
  loader: async ({ context: { queryClient }, params: { divisionId } }) => {
    const [groups] = await Promise.all([
      queryClient.query(groupsQuery(divisionId)),
      queryClient.query(playersWithoutGroupQuery(divisionId)),
    ]);
    await Promise.all(groups.map((group) => queryClient.query(standingsQuery(group.id))));
  },
  component: GroupsPage,
});

function GroupsPage() {
  const { divisionId } = Route.useParams();
  const { size = "m" } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const zoom = (step: number) => {
    const next = groupSizeOrder[groupSizeOrder.indexOf(size) + step];
    if (next) void navigate({ search: { size: next === "m" ? undefined : next }, replace: true });
  };
  const { data: division } = useSuspenseQuery(divisionQuery(divisionId));
  const { data: groups } = useSuspenseQuery(groupsQuery(divisionId));
  const { data: participants } = useSuspenseQuery(participantsQuery(divisionId));
  const draw = useMutation({ mutationFn: () => commands.drawGroups(divisionId) });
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
        <Button onClick={() => draw.mutate()} disabled={draw.isPending}>
          <Shuffle />
          Auslosen
        </Button>
        <ConfirmButton
          variant="outline"
          title="Alle Spieler aus den Gruppen nehmen?"
          description="Die Gruppen bleiben, alle Spieler und ihre Gruppenspiele werden entfernt."
          confirmLabel="Gruppen leeren"
          onConfirm={() => clear.mutate()}
        >
          Gruppen leeren
        </ConfirmButton>
        <ConfirmButton
          title="Gruppen löschen?"
          description="Löscht alle Gruppen dieser Klasse mit ihren Spielen und Ergebnissen."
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
          <Button variant="ghost" size="icon-sm" aria-label="Kleiner" onClick={() => zoom(-1)} disabled={size === "s"}>
            <ZoomOut />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label="Größer" onClick={() => zoom(1)} disabled={size === "l"}>
            <ZoomIn />
          </Button>
        </div>
      </div>
      <GroupsBoard divisionId={divisionId} groups={groups} qualifying={division.qualifying_places ?? 0} size={size} />
    </div>
  );
}
