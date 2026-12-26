import { useNavigate } from "@tanstack/react-router";
import type { Actions } from "@/components/ActionMenu";
import type { Player } from "@/types/db";
import { useDeletePlayer } from "./useDeletePlayer";

export function usePlayerActions(openPlayer: (playerId: number) => void) {
  const navigate = useNavigate();
  const remove = useDeletePlayer();
  return (player: Player): Actions => [
    {
      label: "Spiele und Ergebnisse",
      onSelect: () => void navigate({ to: "/players/$playerId", params: { playerId: player.id } }),
    },
    { label: "Bearbeiten", onSelect: () => openPlayer(player.id) },
    { label: "Spieler löschen", destructive: true, separated: true, onSelect: () => remove.mutate(player) },
  ];
}
