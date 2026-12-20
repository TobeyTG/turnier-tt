import { commands } from "@/bindings";
import { MatchDetails } from "@/types/db";
import { errorMessage } from "@/utils/errorMessage";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { useRef, useState } from "react";
import { cn } from "@/utils/cn";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";

interface MatchDialogProps {
  open: boolean;
  setOpen: (value: boolean) => void;
  match: MatchDetails | undefined;
  setSelectedMatch?: (value: MatchDetails | undefined) => void;
}

function notationOf(match: MatchDetails | undefined): string {
  return (match?.sets ?? [])
    .map((set) => (set.player1_score > set.player2_score ? `${set.player2_score}` : `-${set.player1_score}`))
    .join(" ");
}

export default function MatchDialog({ open, setOpen, match, setSelectedMatch }: MatchDialogProps) {
  const [scoreInput, setScoreInput] = useState(() => notationOf(match));
  const [loadedMatchId, setLoadedMatchId] = useState(match?.match.id);
  if (match && match.match.id !== loadedMatchId) {
    setLoadedMatchId(match.match.id);
    setScoreInput(notationOf(match));
  }
  const savingRef = useRef(false);

  const previewQuery = useQuery({
    queryKey: ["result-preview", match?.match.id, scoreInput],
    queryFn: () => commands.previewResult(match!.match.id, scoreInput),
    enabled: match !== undefined,
    placeholderData: keepPreviousData,
  });

  if (!match) return null;

  const preview = previewQuery.data;
  const scoresOf = (side: "player1" | "player2") =>
    Array.from({ length: preview?.max_sets ?? 5 }, (_, index) => preview?.sets[index]?.[side] ?? 0);

  const handleSave = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    try {
      await commands.enterResult(match.match.id, scoreInput);
      handleDialogChange(false);
    } catch (error) {
      toast.error("Fehler beim Speichern: " + errorMessage(error));
    } finally {
      savingRef.current = false;
    }
  };

  const handleDialogChange = (isOpen: boolean) => {
    setOpen(isOpen);
    if (!isOpen) {
      setTimeout(() => {
        setSelectedMatch?.(undefined);
        setLoadedMatchId(undefined);
        setScoreInput("");
      }, 200);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleDialogChange} modal={true} disablePointerDismissal>
      <DialogContent className="w-screen" onKeyDown={(event) => event.key === "Enter" && handleSave()}>
        <DialogHeader className="mt-4 flex flex-row items-center justify-between">
          <DialogTitle className="header-font text-xl font-bold text-green-600">Spieleingabe</DialogTitle>
          <span className="header-font flex items-center justify-center text-sm font-bold text-gray-500">
            {match.group?.name}
          </span>
        </DialogHeader>
        <span className="mb-5 w-full border-b-2 border-solid border-blue-500"></span>
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <DialogDescription
              className={cn("font-bold", preview?.winner === "player1" ? "text-lg text-green-500" : "text-black")}
            >
              {match.player1?.first_name} {match.player1?.last_name}
            </DialogDescription>
            <div className="flex gap-2">
              {scoresOf("player1").map((score, index) => (
                <div
                  key={index}
                  className="w-10 truncate border-2 border-solid border-black p-2 text-center font-semibold text-black"
                >
                  {score}
                </div>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between">
            <DialogDescription
              className={cn("font-bold", preview?.winner === "player2" ? "text-lg text-green-500" : "text-black")}
            >
              {match.player2?.first_name} {match.player2?.last_name}
            </DialogDescription>
            <div className="flex gap-2">
              {scoresOf("player2").map((score, index) => (
                <div
                  key={index}
                  className="w-10 truncate border-2 border-solid border-black p-2 text-center font-semibold text-black"
                >
                  {score}
                </div>
              ))}
            </div>
          </div>
          <div className="mt-12 flex flex-row justify-between">
            <div className="flex items-center gap-2 text-black">
              <span>Ergebnis (Detail):</span>
              <input
                className="rounded-md border-4 border-solid border-gray-200"
                onChange={(event) => setScoreInput(event.target.value)}
                value={scoreInput}
              />
              {preview?.error && <span className="text-sm text-red-600">{preview.error}</span>}
            </div>
            <button
              className="max-h-fit rounded-md bg-green-500 p-2 font-bold text-white transition-colors duration-200 hover:bg-green-700"
              onClick={handleSave}
            >
              {match.match.done ? "Ändern" : "Speichern"}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
