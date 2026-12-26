import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { scoreSheetsQuery, sheetTemplatesQuery } from "@/queries";
import type { MatchDetails } from "@/types/db";
import { SheetDrawing } from "../components/SheetDrawing";
import { type SheetFormat, sheetFormats } from "../lib/sheetFormat";

/** The sheets of these matches (`undefined` is an empty one), or none as long as one of them is missing. */
export function useMatchSheets(
  matches: (MatchDetails | undefined)[],
  format: SheetFormat,
): { sheets: ReactNode[] | undefined; error: Error | null } {
  const { size } = sheetFormats[format];
  const ids = matches.flatMap((match) => (match ? [match.match.id] : []));
  const templates = useQuery(sheetTemplatesQuery(size));
  const filled = useQuery({
    ...scoreSheetsQuery(size, ids),
    // Sheets stay on screen while the list changes, but never in the wrong size.
    placeholderData: (previous, query) => (query?.queryKey[1] === size ? previous : undefined),
  });
  const drawings = matches.map((match) => (match ? filled.data?.[match.match.id] : templates.data?.blank));
  const complete = drawings.every((sheet) => sheet !== undefined);
  return {
    sheets: complete ? drawings.map((sheet, index) => <SheetDrawing key={index} sheet={sheet} />) : undefined,
    error: templates.error ?? filled.error,
  };
}
