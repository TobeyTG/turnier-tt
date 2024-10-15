import { Division, Group, Match, MatchSet, Player } from "@/types/db";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { useState } from "react";
import { cn } from "@/utils/cn";
import { saveMatchStats } from "@/backend/set";
import { initialMatchStats, MatchStats, parseScoreInput } from "@/utils/matchUtils";
import { useQueryClient } from "@tanstack/react-query";
import { setMatchDone } from "@/backend/match";

interface MatchDialogProps {
  open: boolean;
  setOpen: (value: boolean) => void;
  match: [Match, Player, Player, Group, Division, MatchSet[]] | undefined;
}

export default function MatchDialog({ open, setOpen, match }: MatchDialogProps) {
  if (!match) return null;

  const [matchStats, setMatchStats] = useState<MatchStats>(initialMatchStats);
  const queryClient = useQueryClient();

  const handleSave = async () => {
    await Promise.all([saveMatchStats(match[0], matchStats), setMatchDone(match[0])]);
    queryClient.invalidateQueries({ queryKey: ["matches"] });
    handleDialogChange(false);
  };

  const handleDialogChange = (isOpen: boolean) => {
    setOpen(isOpen);
    if (!isOpen) {
      setTimeout(() => {
        setMatchStats(initialMatchStats);
      }, 200);
    }
  };

  const handleScoreInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    const scoreInput = event.target.value;
    const updatedMatchStats = parseScoreInput(scoreInput);
    setMatchStats(updatedMatchStats);
  };

  return (
    <Dialog open={open} onOpenChange={handleDialogChange} modal={true}>
      <DialogContent onInteractOutside={(event) => event.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="mt-4 flex items-center justify-between">
            <h2 className="header-font text-xl font-bold text-green-600">Spieleingabe</h2>
            <h3 className="header-font flex items-center justify-center text-sm font-bold text-gray-500">
              {match[3].name}
            </h3>
          </DialogTitle>
          <span className="mb-5 mt-5 h-full w-full border-2 border-solid border-blue-500"></span>
          <DialogDescription className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div
                className={cn("font-bold", matchStats.winner === "player1" ? "text-lg text-green-500" : "text-black")}
              >
                {match[1].first_name} {match[1].last_name}
              </div>
              <div className="flex gap-2">
                {matchStats.player1_scores.map((score, index) => (
                  <div
                    key={index}
                    className="w-10 border-2 border-solid border-black p-2 text-center font-semibold text-black"
                  >
                    {score}
                  </div>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between">
              <div
                className={cn("font-bold", matchStats.winner === "player2" ? "text-lg text-green-500" : "text-black")}
              >
                {match[2].first_name} {match[2].last_name}
              </div>
              <div className="flex gap-2">
                {matchStats.player2_scores.map((score, index) => (
                  <div
                    key={index}
                    className="w-10 border-2 border-solid border-black p-2 text-center font-semibold text-black"
                  >
                    {score}
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-12 flex flex-row justify-between">
              <div className="flex items-center gap-2 text-black">
                <span>Ergebnis (Detail):</span>
                <input className="rounded-md border-4 border-solid border-gray-200" onChange={handleScoreInput} />
              </div>
              <button
                className="max-h-fit rounded-md bg-green-500 p-2 font-bold text-white transition-colors duration-200 hover:bg-green-700"
                onClick={handleSave}
              >
                Speichern
              </button>
            </div>
          </DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  );
}
