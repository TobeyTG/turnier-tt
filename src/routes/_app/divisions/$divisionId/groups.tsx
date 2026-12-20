import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Shuffle } from "lucide-react";
import { commands } from "@/bindings";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Button } from "@/components/ui/button";
import { GroupSetup } from "@/features/groups/GroupSetup";
import { GroupsBoard } from "@/features/groups/GroupsBoard";
import { divisionQuery, groupsQuery, participantsQuery, playersWithoutGroupQuery } from "@/queries";

export const Route = createFileRoute("/_app/divisions/$divisionId/groups")({
  staticData: { title: "Gruppen" },
  loader: ({ context: { queryClient }, params: { divisionId } }) =>
    Promise.all([
      queryClient.ensureQueryData(groupsQuery(divisionId)),
      queryClient.ensureQueryData(playersWithoutGroupQuery(divisionId)),
    ]),
  component: GroupsPage,
});

function GroupsPage() {
  const { divisionId } = Route.useParams();
  const { data: division } = useSuspenseQuery(divisionQuery(divisionId));
  const { data: groups } = useSuspenseQuery(groupsQuery(divisionId));
  const { data: participants } = useSuspenseQuery(participantsQuery(divisionId));
  const draw = useMutation({ mutationFn: () => commands.drawGroups(divisionId) });
  const clear = useMutation({ mutationFn: () => commands.clearGroups(divisionId) });
  const remove = useMutation({ mutationFn: () => commands.deleteGroups(divisionId) });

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
      </div>
      <GroupsBoard divisionId={divisionId} groups={groups} qualifying={division.qualifying_places ?? 0} />
    </div>
  );
}
