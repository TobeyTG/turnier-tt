import { Division } from "@/types/db";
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
import { toast } from "sonner";
import { useState } from "react";
import { deleteDivisionById } from "@/backend/division";
import { useNavigate } from "@tanstack/react-router";

interface DivisionDeleteDialogProps {
  division: Division;
  queryClient: QueryClient;
}

export default function DivisionDeleteDialog({ division, queryClient }: DivisionDeleteDialogProps) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const deleteMutation = useMutation({
    mutationFn: deleteDivisionById,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["division", division.id] });
      navigate({ to: "/division/list" });
      toast.success("Spielklasse wurde gelöscht");
    },
    onError: (error) => {
      toast.error("Fehler beim Löschen der Spielklasse. Bitte versuchen Sie es später erneut.");
      console.error("Delete player error:", error);
    },
  });

  const handleDelete = async () => {
    await deleteMutation.mutateAsync(division.id);
    setOpen(false);
  };

  const showDialog = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setOpen(true);
  };

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <button className="rounded bg-red-500 px-4 py-2 font-bold text-white hover:bg-red-700" onClick={showDialog}>
        Löschen
      </button>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="text-green-600">Willst du wirklich die Spielklasse löschen?</AlertDialogTitle>
          <AlertDialogDescription>
            Die Spielklasse wird unwiderruflich gelöscht. Diese Aktion kann nicht rückgängig gemacht werden.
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
