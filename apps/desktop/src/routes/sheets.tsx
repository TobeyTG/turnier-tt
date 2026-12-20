import type { ReactNode } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { z } from "zod";
import { commands } from "@/bindings";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import { stageLabel } from "@/features/matches/status";
import { divisionMatchesQuery, matchQuery } from "@/queries";
import type { MatchDetails } from "@/types/db";
import { playerName } from "@/utils/format";

export const Route = createFileRoute("/sheets")({
  /**
   * `?division=3`: the class's open matches whose sheet is not printed yet (`&all=true`: every
   * open match); `?match=12`: one sheet, e.g. to reprint it; `?blank=8`: empty sheets.
   */
  validateSearch: z.object({
    division: z.coerce.number().int().optional(),
    match: z.coerce.number().int().optional(),
    all: z.coerce.boolean().catch(false),
    blank: z.coerce.number().int().min(1).max(100).catch(8),
  }),
  component: Sheets,
});

function Sheets() {
  const { division, match } = Route.useSearch();
  if (match !== undefined) return <MatchSheet matchId={match} />;
  return division === undefined ? <BlankSheets /> : <DivisionSheets divisionId={division} />;
}

function BlankSheets() {
  const { blank } = Route.useSearch();
  return <SheetPage sheets={Array.from({ length: blank }, () => undefined)} />;
}

function MatchSheet({ matchId }: { matchId: number }) {
  const { data: match } = useSuspenseQuery(matchQuery(matchId));
  return <SheetPage sheets={[match]} />;
}

function DivisionSheets({ divisionId }: { divisionId: number }) {
  const { all } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: matches } = useSuspenseQuery(divisionMatchesQuery(divisionId));
  const open = matches
    .filter((m) => !m.match.done && m.player1 && m.player2 && (all || !m.match.sheet_printed))
    .toSorted((a, b) => (a.match.round ?? 0) - (b.match.round ?? 0) || a.match.id - b.match.id);
  return (
    <SheetPage
      sheets={open}
      options={
        <Field orientation="horizontal">
          <Checkbox
            id="sheets-all"
            checked={all}
            onCheckedChange={(checked) => navigate({ search: (s) => ({ ...s, all: !!checked }), replace: true })}
          />
          <FieldLabel htmlFor="sheets-all" className="font-normal">
            Auch schon gedruckte
          </FieldLabel>
        </Field>
      }
    />
  );
}

function SheetPage({ sheets, options }: { sheets: (MatchDetails | undefined)[]; options?: ReactNode }) {
  const print = async () => {
    const ids = sheets.flatMap((m) => (m ? [m.match.id] : []));
    if (ids.length) await commands.markSheetsPrinted(ids);
    window.print();
  };
  return (
    <div className="p-8 print:p-0">
      <div className="mb-6 flex items-center justify-between gap-4 print:hidden">
        <p className="text-sm text-muted-foreground">
          {sheets.length ? `${sheets.length} Schiedsrichterzettel` : "Keine offenen Spiele ohne gedruckten Zettel"}
        </p>
        <div className="flex items-center gap-4">
          {options}
          <Button disabled={!sheets.length} onClick={() => void print()}>
            <Printer />
            Drucken
          </Button>
        </div>
      </div>
      <div className="mx-auto grid max-w-3xl gap-8 print:max-w-none print:gap-0">
        {sheets.map((match, index) => (
          <ScoreSheet key={match?.match.id ?? index} match={match} />
        ))}
      </div>
    </div>
  );
}

const SETS = 5;

/** A field to write on, pre-filled where the match is known. */
const line = (value?: string) => (
  <span className="min-w-0 flex-1 truncate border-b border-foreground/60 px-1 pb-0.5">{value ?? " "}</span>
);

/** Half an A4 page: two sheets per printed page. */
function ScoreSheet({ match }: { match: MatchDetails | undefined }) {
  return (
    <article
      aria-label="Schiedsrichterzettel"
      className="flex h-[148mm] break-inside-avoid flex-col gap-4 border border-dashed p-6 text-sm print:border-x-0 print:border-t-0 print:[&:nth-child(2n)]:break-after-page"
    >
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
          {(["1", "2"] as const).map((side) => (
            <tr key={side}>
              <td className="h-14 truncate border p-2 text-left text-base font-medium">
                {match ? playerName(match[`player${side}`], match[`partner${side}`]) : ""}
              </td>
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
    </article>
  );
}
