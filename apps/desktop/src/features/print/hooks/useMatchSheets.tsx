import type { ReactNode } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { scoreSheetsQuery, sheetTemplatesQuery } from "@/queries";
import type { MatchDetails } from "@/types/db";
import { WideSheet } from "../components/ScoreSheet";
import { SheetDrawing } from "../components/SheetDrawing";
import { type SheetFormat, sheetFormats } from "../lib/sheetFormat";

/** The sheets of these matches (`undefined` is an empty one), or none as long as one of them is missing. */
export function useMatchSheets(
  matches: (MatchDetails | undefined)[],
  format: SheetFormat,
): { sheets: ReactNode[] | undefined; error: Error | null } {
  const { compact } = sheetFormats[format];
  const ids = matches.flatMap((match) => (match ? [match.match.id] : []));
  const templates = useQuery({ ...sheetTemplatesQuery, enabled: compact });
  const filled = useQuery({ ...scoreSheetsQuery(ids), enabled: compact, placeholderData: keepPreviousData });

  if (!compact) {
    return { sheets: matches.map((match, index) => <WideSheet key={index} match={match} />), error: null };
  }
  const drawings = matches.map((match) => (match ? filled.data?.[match.match.id] : templates.data?.blank));
  const complete = drawings.every((sheet) => sheet !== undefined);
  return {
    sheets: complete ? drawings.map((sheet, index) => <SheetDrawing key={index} sheet={sheet} />) : undefined,
    error: templates.error ?? filled.error,
  };
}
