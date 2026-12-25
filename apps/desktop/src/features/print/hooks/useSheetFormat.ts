import { useState } from "react";
import { readSheetFormat, type SheetFormat, storeSheetFormat } from "../lib/sheetFormat";

export function useSheetFormat() {
  const [format, setFormat] = useState(readSheetFormat);
  const set = (next: SheetFormat) => {
    storeSheetFormat(next);
    setFormat(next);
  };
  return [format, set] as const;
}
