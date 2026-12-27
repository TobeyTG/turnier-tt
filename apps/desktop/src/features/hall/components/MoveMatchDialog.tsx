import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useLastDefined } from "@/hooks/useLastDefined";
import type { MatchDetails } from "@/types/db";
import { playerName } from "@/utils/format";

interface MoveMatchDialogProps {
  match: MatchDetails | undefined;
  freeTables: number[];
  onMove: (matchId: number, table: number) => void;
  onClose: () => void;
}

export function MoveMatchDialog({ match, freeTables, onMove, onClose }: MoveMatchDialogProps) {
  const shown = useLastDefined(match);
  return (
    <Dialog open={!!match} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>An anderen Tisch legen</DialogTitle>
          <DialogDescription>
            {shown &&
              `${playerName(shown.player1, shown.partner1)} – ${playerName(shown.player2, shown.partner2)}, jetzt an Tisch ${shown.match.table_name}. Die Spielzeit läuft weiter.`}
          </DialogDescription>
        </DialogHeader>
        {freeTables.length > 0 ? (
          <div className="flex max-h-72 flex-wrap gap-2 overflow-y-auto">
            {freeTables.map((table) => (
              <Button
                key={table}
                variant="outline"
                onClick={() => {
                  if (match) onMove(match.match.id, table);
                  onClose();
                }}
              >
                Tisch {table}
              </Button>
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground">Gerade ist kein Tisch frei.</p>
        )}
      </DialogContent>
    </Dialog>
  );
}
