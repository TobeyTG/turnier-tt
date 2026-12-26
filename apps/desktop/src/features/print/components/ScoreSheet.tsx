import type { ReactNode } from "react";
import { stageLabel } from "@/features/matches/lib/status";
import type { MatchDetails } from "@/types/db";
import { playerName } from "@/utils/format";
import { cn } from "@/utils/cn";
import { type SheetFormat, sheetFormats } from "../lib/sheetFormat";

const SETS = 5;
const sides = ["1", "2"] as const;

const line = (value?: string) => (
  <span className="min-w-0 flex-1 truncate border-b border-foreground/60 px-1 pb-0.5">{value ?? " "}</span>
);

const name = (match: MatchDetails | undefined, side: "1" | "2") =>
  match ? playerName(match[`player${side}`], match[`partner${side}`]) : "";

export function WideSheet({ match }: { match: MatchDetails | undefined }) {
  return (
    <>
      <header className="flex gap-4">
        <span className="flex flex-1 gap-2">Klasse {line(match?.division?.name)}</span>
        <span className="flex flex-1 gap-2">Runde {line(match ? stageLabel(match) : undefined)}</span>
        <span className="flex w-32 gap-2">Spiel {line(match ? String(match.match.id) : undefined)}</span>
        <span className="flex w-24 gap-2">Tisch {line()}</span>
      </header>
      <table className="w-full table-fixed border-collapse text-center">
        <thead>
          <tr>
            <th className="w-2/5 border p-2 text-left font-medium">Spieler</th>
            {Array.from({ length: SETS }, (_, index) => (
              <th key={index} className="border p-2 font-medium">
                {index + 1}. Satz
              </th>
            ))}
            <th className="border p-2 font-medium">Sätze</th>
          </tr>
        </thead>
        <tbody>
          {sides.map((side) => (
            <tr key={side}>
              <td className="h-14 truncate border p-2 text-left text-base font-medium">{name(match, side)}</td>
              {Array.from({ length: SETS + 1 }, (_, index) => (
                <td key={index} className="border" />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <footer className="mt-auto flex gap-8">
        <span className="flex flex-1 gap-2">Sieger {line()}</span>
        <span className="flex flex-1 gap-2">Unterschrift Schiedsrichter {line()}</span>
      </footer>
    </>
  );
}

export function SheetPages({ sheets, format }: { sheets: ReactNode[]; format: SheetFormat }) {
  const f = sheetFormats[format];
  const pages = Array.from({ length: Math.ceil(sheets.length / f.perPage) }, (_, page) =>
    sheets.slice(page * f.perPage, (page + 1) * f.perPage),
  );
  return (
    <>
      <style>{`@page { size: ${f.paper}; margin: 0; }`}</style>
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
                "flex min-h-0 flex-col overflow-hidden border-dashed border-foreground/30 text-foreground",
                !f.compact && "gap-4 p-6 text-sm",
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
