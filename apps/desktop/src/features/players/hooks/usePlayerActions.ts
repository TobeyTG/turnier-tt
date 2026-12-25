import type { Actions } from "@/components/ActionMenu";
import type { Player } from "@/types/db";
import { useDeletePlayer } from "./useDeletePlayer";

export function usePlayerActions(openPlayer: (playerId: number) => void) {
  const remove = useDeletePlayer();
  return (player: Player): Actions => [
    { label: "Bearbeiten", onSelect: () => openPlayer(player.id) },
    { label: "Spieler löschen", destructive: true, separated: true, onSelect: () => remove.mutate(player) },
  ];
}
