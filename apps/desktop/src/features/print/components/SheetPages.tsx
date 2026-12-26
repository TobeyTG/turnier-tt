import type { ReactNode } from "react";
import { cn } from "@/utils/cn";
import { type SheetFormat, sheetFormats } from "../lib/sheetFormat";

export function SheetPages({ sheets, format }: { sheets: ReactNode[]; format: SheetFormat }) {
  const f = sheetFormats[format];
  const pages = Array.from({ length: Math.ceil(sheets.length / f.perPage) }, (_, page) =>
    sheets.slice(page * f.perPage, (page + 1) * f.perPage),
  );
  return (
    <>
      <style>{`@page { size: ${f.width}mm ${f.height}mm; margin: 0; }`}</style>
      {pages.map((page, pageIndex) => (
        <div
          key={pageIndex}
          className="grid break-after-page overflow-hidden bg-white shadow-sm ring-1 ring-border print:shadow-none print:ring-0"
          style={{
            width: `${f.width}mm`,
            height: `${f.height}mm`,
            gridTemplateColumns: `repeat(${f.columns}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${f.perPage / f.columns}, minmax(0, 1fr))`,
          }}
        >
          {page.map((sheet, index) => (
            <article
              key={index}
              aria-label="Schiedsrichterzettel"
              className={cn(
                "min-h-0 overflow-hidden border-dashed border-foreground/30",
                f.perPage > 1 && "border-b",
                f.columns > 1 && index % f.columns === 0 && "border-r",
              )}
            >
              {sheet}
            </article>
          ))}
        </div>
      ))}
    </>
  );
}
