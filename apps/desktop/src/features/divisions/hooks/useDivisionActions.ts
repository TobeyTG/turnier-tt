import { useNavigate } from "@tanstack/react-router";
import type { Actions } from "@/components/ActionMenu";
import { useHiddenPages } from "@/features/settings/hooks/useHiddenPages";
import type { Division } from "@/types/db";
import { printDivision, printDivisionSheets } from "../lib/print";
import { useDeleteDivision } from "./useDeleteDivision";

export function useDivisionActions() {
  const navigate = useNavigate();
  const [hidden] = useHiddenPages();
  const remove = useDeleteDivision();
  return (division: Division): Actions => [
    !hidden.has("/hall") && {
      label: "Spiele in der Halle zeigen",
      onSelect: () => void navigate({ to: "/hall", search: { division: division.id } }),
    },
    { label: "Schiedsrichterzettel drucken", onSelect: () => void printDivisionSheets(division) },
    { label: "Gruppen und KO-Baum drucken", onSelect: () => void printDivision(division) },
    {
      label: "Einstellungen",
      onSelect: () => void navigate({ to: "/divisions/$divisionId/settings", params: { divisionId: division.id } }),
    },
    {
      label: "Spielklasse löschen",
      destructive: true,
      separated: true,
      onSelect: () => remove.mutate(division),
    },
  ];
}
