import { stageLabel } from "@/features/matches/status";
import type { MatchDetails } from "@/types/db";
import { playerName } from "@/utils/format";
import { cn } from "@/utils/cn";
import { type SheetFormat, sheetFormats } from "./sheetFormat";

const SETS = 5;
const sides = ["1", "2"] as const;

/** A field to write on, pre-filled where the match is known. */
const line = (value?: string) => (
  <span className="min-w-0 flex-1 truncate border-b border-foreground/60 px-1 pb-0.5">{value ?? " "}</span>
);

const name = (match: MatchDetails | undefined, side: "1" | "2") =>
  match ? playerName(match[`player${side}`], match[`partner${side}`]) : "";

/** Wide sheet (A5 landscape): one row per player, one column per set. */
function WideSheet({ match }: { match: MatchDetails | undefined }) {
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

/** Narrow sheet (A6 portrait): the players side by side, one row per set. */
function CompactSheet({ match }: { match: MatchDetails | undefined }) {
  return (
    <>
      <header className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5">
        <span className="flex gap-1.5">Klasse {line(match?.division?.name)}</span>
        <span className="flex w-20 gap-1.5">Spiel {line(match ? String(match.match.id) : undefined)}</span>
        <span className="flex gap-1.5">Runde {line(match ? stageLabel(match) : undefined)}</span>
        <span className="flex w-20 gap-1.5">Tisch {line()}</span>
      </header>
      <table className="w-full table-fixed border-collapse text-center">
        <thead>
          <tr>
            <th className="w-12 border p-1 font-medium" />
            {sides.map((side) => (
              <td key={side} className="h-12 border p-1 text-sm leading-tight font-medium break-words">
                {name(match, side)}
              </td>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: SETS }, (_, index) => (
            <tr key={index}>
              <th className="h-9 border font-medium">{index + 1}.</th>
              <td className="border" />
              <td className="border" />
            </tr>
          ))}
          <tr>
            <th className="h-9 border font-medium">Sätze</th>
            <td className="border" />
            <td className="border" />
          </tr>
        </tbody>
      </table>
      <footer className="mt-auto flex flex-col gap-2.5">
        <span className="flex gap-1.5">Sieger {line()}</span>
        <span className="flex gap-1.5">Unterschrift {line()}</span>
      </footer>
    </>
  );
}

/**
 * Score sheets laid out on sheets of paper of the chosen format: on screen as pages with cut
 * lines, in print one page per sheet of paper.
 */
export function SheetPages({ sheets, format }: { sheets: (MatchDetails | undefined)[]; format: SheetFormat }) {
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
          {page.map((match, index) => (
            <article
              key={match?.match.id ?? index}
              aria-label="Schiedsrichterzettel"
              className={cn(
                "flex min-h-0 flex-col border-dashed border-foreground/30 text-foreground",
                f.compact ? "gap-3 p-4 text-xs" : "gap-4 p-6 text-sm",
                f.perPage > 1 && "border-b",
                f.columns > 1 && index % f.columns === 0 && "border-r",
              )}
            >
              {f.compact ? <CompactSheet match={match} /> : <WideSheet match={match} />}
            </article>
          ))}
        </div>
      ))}
    </>
  );
}
