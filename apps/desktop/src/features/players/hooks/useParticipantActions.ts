import { useNavigate } from "@tanstack/react-router";
import type { Participant_Serialize as Participant } from "@/bindings";
import type { Actions } from "@/components/ActionMenu";
import type { Division } from "@/types/db";
import { playerName } from "@/utils/format";
import { useLeaveDivision } from "./useLeaveDivision";

export function useParticipantActions(division: Pick<Division, "id" | "name">) {
  const navigate = useNavigate();
  const leave = useLeaveDivision(division);
  const edit = (playerId: number) => void navigate({ to: "/players", search: { player: playerId } });

  return (participant: Participant): Actions => {
    const { player, partner } = participant;
    return [
      { label: partner ? `${playerName(player)} bearbeiten` : "Spieler bearbeiten", onSelect: () => edit(player.id) },
      !!partner && { label: `${playerName(partner)} bearbeiten`, onSelect: () => edit(partner.id) },
      {
        label: partner ? "Paar aus der Klasse abmelden" : "Aus der Klasse abmelden",
        destructive: true,
        separated: true,
        onSelect: () => leave.mutate(participant),
      },
    ];
  };
}
