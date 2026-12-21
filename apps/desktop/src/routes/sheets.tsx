import type { ReactNode } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { z } from "zod";
import { commands } from "@/bindings";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import { OptionSelect } from "@/components/OptionSelect";
import { SheetPages } from "@/features/print/ScoreSheet";
import { sheetFormatLabels, useSheetFormat } from "@/features/print/sheetFormat";
import { divisionMatchesQuery, matchQuery } from "@/queries";
import type { MatchDetails } from "@/types/db";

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
  const [format, setFormat] = useSheetFormat();
  return (
    <div className="p-8 print:p-0">
      <div className="mb-6 flex items-center justify-between gap-4 print:hidden">
        <p className="text-sm text-muted-foreground">
          {sheets.length ? `${sheets.length} Schiedsrichterzettel` : "Keine offenen Spiele ohne gedruckten Zettel"}
        </p>
        <div className="flex items-center gap-4">
          {options}
          <OptionSelect options={sheetFormatLabels} value={format} onValueChange={setFormat} aria-label="Format" />
          <Button disabled={!sheets.length} onClick={() => void print()}>
            <Printer />
            Drucken
          </Button>
        </div>
      </div>
      <div className="flex flex-col items-center gap-8 print:block">
        <SheetPages sheets={sheets} format={format} />
      </div>
    </div>
  );
}
