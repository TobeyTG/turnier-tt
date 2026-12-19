import { MatchDetails } from "@/types/db";
import { errorMessage } from "@/utils/errorMessage";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { useRef, useState } from "react";
import { cn } from "@/utils/cn";
import { saveMatchStats } from "@/backend/set";
import {
  generateMatchStats,
  generateInputStringFromMatchStats,
  initialMatchStats,
  MatchStats,
  parseScoreInput,
} from "@/utils/matchUtils";
import { useQueryClient } from "@tanstack/react-query";
import { setMatchDone } from "@/backend/match";
import { toast } from "sonner";

interface MatchDialogProps {
  open: boolean;
  setOpen: (value: boolean) => void;
  match: MatchDetails | undefined;
  setSelectedMatch?: (value: MatchDetails | undefined) => void;
}

type MatchTuple = NonNullable<MatchDialogProps["match"]>;

function statsFor(match: MatchTuple | undefined): MatchStats {
  return match && match.sets.length > 0 ? generateMatchStats(match.sets) : initialMatchStats;
}

function inputFor(match: MatchTuple | undefined): string {
  return match && match.sets.length > 0 ? generateInputStringFromMatchStats(statsFor(match)) : "";
}

export default function MatchDialog({ open, setOpen, match, setSelectedMatch }: MatchDialogProps) {
  const [matchStats, setMatchStats] = useState<MatchStats>(() => statsFor(match));
  const [scoreInput, setScoreInput] = useState<string>(() => inputFor(match));
  const [loadedMatch, setLoadedMatch] = useState(match);
  if (match && match !== loadedMatch) {
    setLoadedMatch(match);
    setMatchStats(statsFor(match));
    setScoreInput(inputFor(match));
  }
  const debounceRef = useRef<boolean>(false);
  const queryClient = useQueryClient();

  if (!match) return null;

  const handleSave = async () => {
    if (debounceRef.current) return;
    debounceRef.current = true;
    try {
      await Promise.all([
        saveMatchStats(match.match, matchStats, match.match.done),
        setMatchDone(match.match, matchStats.winner!),
      ]);
      queryClient.invalidateQueries({ queryKey: ["matches-in-group", match.match.group_id] });
      queryClient.invalidateQueries({ queryKey: ["matches-not-done"] });
      queryClient.invalidateQueries({ queryKey: ["matches-done"] });
      handleDialogChange(false);
    } catch (error) {
      if (error instanceof Error) {
        toast.error("Fehler beim Speichern: " + error.message);
        setScoreInput("");
        setMatchStats(initialMatchStats);
      } else {
        toast.error("Fehler beim Speichern: " + errorMessage(error));
      }
    } finally {
      setTimeout(() => {
        debounceRef.current = false;
        setScoreInput("");
      }, 300);
    }
  };

  const handleDialogChange = (isOpen: boolean) => {
    setOpen(isOpen);
    if (!isOpen) {
      setTimeout(() => {
        if (setSelectedMatch) {
          setSelectedMatch(undefined);
        }
        setMatchStats(initialMatchStats);
        setScoreInput("");
      }, 200);
    }
  };

  const handleScoreInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    const scoreInput = event.target.value;
    setScoreInput(scoreInput);
    const updatedMatchStats = parseScoreInput(scoreInput);
    setMatchStats(updatedMatchStats);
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
              className={cn("font-bold", matchStats.winner === "player1" ? "text-lg text-green-500" : "text-black")}
            >
              {match.player1?.first_name} {match.player1?.last_name}
            </DialogDescription>
            <div className="flex gap-2">
              {matchStats.player1_scores.map((score, index) => (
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
              className={cn("font-bold", matchStats.winner === "player2" ? "text-lg text-green-500" : "text-black")}
            >
              {match.player2?.first_name} {match.player2?.last_name}
            </DialogDescription>
            <div className="flex gap-2">
              {matchStats.player2_scores.map((score, index) => (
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
                onChange={handleScoreInput}
                value={scoreInput}
              />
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
