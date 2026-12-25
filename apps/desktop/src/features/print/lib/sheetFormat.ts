/**
 * How score sheets go on paper, as MKTT offers it. Kept per computer (localStorage), since the
 * printer and its paper belong to the machine, not to the tournament.
 */
export const sheetFormats = {
  a5: { label: "2× A5 auf A4", paper: "A4", width: 210, height: 297, columns: 1, perPage: 2, compact: false },
  a6: { label: "4× A6 auf A4", paper: "A4", width: 210, height: 297, columns: 2, perPage: 4, compact: true },
  "a6-single": {
    label: "1× A6 (A6-Papier)",
    paper: "A6",
    width: 105,
    height: 148,
    columns: 1,
    perPage: 1,
    compact: true,
  },
} as const;

export type SheetFormat = keyof typeof sheetFormats;

const key = "sheet-format";

export function readSheetFormat(): SheetFormat {
  const stored = localStorage.getItem(key);
  return stored && stored in sheetFormats ? (stored as SheetFormat) : "a5";
}

export const storeSheetFormat = (format: SheetFormat) => localStorage.setItem(key, format);

export const sheetFormatLabels = Object.fromEntries(
  Object.entries(sheetFormats).map(([format, { label }]) => [format, label]),
) as Record<SheetFormat, string>;
