import { Player } from "@/types/db";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../ui/alert-dialog";

import { QueryClient, useMutation } from "@tanstack/react-query";
import { deletePlayer } from "@/backend/player";
import { toast } from "sonner";
import { IconTrash } from "@tabler/icons-react";
import { useState } from "react";

interface PlayerDeleteDialogProps {
  player: Player;
  queryClient: QueryClient;
  resetSelectedPlayer: () => void;
  reset: () => void;
}

export default function PlayerDeleteDialog({
  player,
  queryClient,
  resetSelectedPlayer,
  reset,
}: PlayerDeleteDialogProps) {
  const [open, setOpen] = useState(false);
  const deleteMutation = useMutation({
    mutationFn: deletePlayer,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["players-list"] });
      queryClient.invalidateQueries({ queryKey: ["players-list-no-group"] });
      toast.success("Spieler wurde gelöscht");
      resetSelectedPlayer();
    },
    onError: (error) => {
      toast.error("Fehler beim Löschen des Spielers. Bitte versuchen Sie es später erneut.");
      console.error("Delete player error:", error);
    },
  });

  const handleDelete = async () => {
    if (!player) {
      return reset();
    }
    await deleteMutation.mutateAsync(player.id);
    setOpen(false);
  };

  const showDialog = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (!player) {
      return reset();
    }
    setOpen(true);
  };

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <button
        className="flex w-1/2 items-center justify-center rounded bg-green-600 p-4 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-green-700"
        onClick={showDialog}
      >
        <IconTrash />
      </button>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="text-green-600">Willst du wirklich den Spieler löschen?</AlertDialogTitle>
          <AlertDialogDescription>
            Der Spieler wird unwiderruflich gelöscht. Diese Aktion kann nicht rückgängig gemacht werden.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>abbrechen</AlertDialogCancel>
          <AlertDialogAction onClick={handleDelete} className="bg-red-500 hover:bg-red-700">
            Löschen
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
