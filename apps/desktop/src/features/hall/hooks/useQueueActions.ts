import type { Actions } from "@/components/ActionMenu";
import { useMatchActions } from "@/features/matches/hooks/useMatchActions";
import type { MatchDetails } from "@/types/db";
import { isBusy } from "../lib/fillTables";

interface QueueActionsOptions {
  nextTable: number | undefined;
  busyPlayers: Set<number>;
  calling: boolean;
  onCall: (call: { matchId: number; table: number }) => void;
  onOpenResult: (matchId: number) => void;
}

export function useQueueActions({ nextTable, busyPlayers, calling, onCall, onOpenResult }: QueueActionsOptions) {
  const matchActions = useMatchActions(onOpenResult);
  return (match: MatchDetails): Actions => [
    isBusy(match, busyPlayers)
      ? { label: "Aufrufen: ein Spieler spielt noch", disabled: true, onSelect: () => {} }
      : nextTable === undefined
        ? { label: "Aufrufen: kein Tisch frei", disabled: true, onSelect: () => {} }
        : {
            label: `An Tisch ${nextTable} aufrufen`,
            disabled: calling,
            onSelect: () => onCall({ matchId: match.match.id, table: nextTable }),
          },
    ...matchActions(match),
  ];
}
