import { Division, Group, Match, MatchSet, Player } from "@/types/db";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { useEffect, useRef, useState } from "react";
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
  match: [Match, Player, Player, Group, Division, MatchSet[]] | undefined;
  setSelectedMatch?: (value: [Match, Player, Player, Group, Division, MatchSet[]] | undefined) => void;
}

export default function MatchDialog({ open, setOpen, match, setSelectedMatch }: MatchDialogProps) {
  const [matchStats, setMatchStats] = useState<MatchStats>(initialMatchStats);
  const [scoreInput, setScoreInput] = useState<string>("");
  const debounceRef = useRef<boolean>(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Enter") {
        handleSave();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchStats]);

  useEffect(() => {
    if (match) {
      const existingStats = generateMatchStats(match[5]);
      if (match[5].length > 0) {
        setMatchStats(existingStats);
        setScoreInput(generateInputStringFromMatchStats(existingStats));
      } else {
        setMatchStats(initialMatchStats);
      }
    }
  }, [match]);

  if (!match) return null;

  const handleSave = async () => {
    if (debounceRef.current) return;
    debounceRef.current = true;
    try {
      await Promise.all([
        saveMatchStats(match[0], matchStats, match[0].done),
        setMatchDone(match[0], matchStats.winner!),
      ]);
      queryClient.invalidateQueries({ queryKey: ["matches-in-group", match[0].group_id] });
      queryClient.invalidateQueries({ queryKey: ["matches-not-done"] });
      queryClient.invalidateQueries({ queryKey: ["matches-done"] });
      handleDialogChange(false);
    } catch (error) {
      if (error instanceof Error) {
        toast.error("Fehler beim Speichern: " + error.message);
        setScoreInput("");
        setMatchStats(initialMatchStats);
      } else {
        toast.error("Fehler beim Speichern");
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
    <Dialog open={open} onOpenChange={handleDialogChange} modal={true}>
      <DialogContent onInteractOutside={(event) => event.preventDefault()} className="w-screen">
        <DialogHeader className="mt-4 flex flex-row items-center justify-between">
          <DialogTitle className="header-font text-xl font-bold text-green-600">Spieleingabe</DialogTitle>
          <span className="header-font flex items-center justify-center text-sm font-bold text-gray-500">
            {match[3]?.name}
          </span>
        </DialogHeader>
        <span className="mb-5 w-full border-b-2 border-solid border-blue-500"></span>
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <DialogDescription
              className={cn("font-bold", matchStats.winner === "player1" ? "text-lg text-green-500" : "text-black")}
            >
              {match[1].first_name} {match[1].last_name}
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
              {match[2].first_name} {match[2].last_name}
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
              {match[0].done ? "Ändern" : "Speichern"}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
