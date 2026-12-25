import type { Participant_Serialize as Participant } from "@/bindings";
import type { Actions } from "@/components/ActionMenu";
import { useDeletePlayer } from "@/features/players/hooks/useDeletePlayer";

export function useTeamActions(openTeam: (teamId: number) => void) {
  const remove = useDeletePlayer();
  return ({ player: team }: Participant): Actions => [
    { label: "Mannschaft bearbeiten", onSelect: () => openTeam(team.id) },
    { label: "Mannschaft löschen", destructive: true, separated: true, onSelect: () => remove.mutate(team) },
  ];
}
