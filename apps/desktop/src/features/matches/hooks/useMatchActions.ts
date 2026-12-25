import type { Actions } from "@/components/ActionMenu";
import type { MatchDetails } from "@/types/db";
import { useMatchCommands } from "./useMatchCommands";

export function useMatchActions(openResult: (matchId: number) => void) {
  const { release, printSheet } = useMatchCommands();
  return ({ match }: MatchDetails): Actions => [
    { label: match.done ? "Ergebnis ändern" : "Ergebnis eintragen", onSelect: () => openResult(match.id) },
    !match.done && { label: "Schiedsrichterzettel drucken", onSelect: () => printSheet(match.id) },
    !match.done && !!match.table_name && { label: "Spiel zurücknehmen", onSelect: () => release(match.id) },
  ];
}
