import { type ReactNode, useState } from "react";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { z } from "zod";
import { commands } from "@/bindings";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { OptionSelect } from "@/components/OptionSelect";
import { useSheetFormat } from "@/features/print/hooks/useSheetFormat";
import { sheetFormatLabels } from "@/features/print/lib/sheetFormat";
import { SheetPages } from "@/features/print/components/SheetPages";
import { useMatchSheets } from "@/features/print/hooks/useMatchSheets";
import { divisionMatchesQuery, matchQuery } from "@/queries";
import type { MatchDetails } from "@/types/db";
import { errorMessage } from "@/utils/errorMessage";

export const Route = createFileRoute("/sheets")({
  /**
   * `?division=3`: the class's open matches whose sheet is not printed yet (`&all=true`: every
   * open match; `&group=4`, `&round=2`: only that group or round); `?match=12`: one sheet, e.g. to reprint it; `?blank=8`: empty sheets.
   */
  validateSearch: z.object({
    division: z.coerce.number().int().optional(),
    match: z.coerce.number().int().optional(),
    all: z.coerce.boolean().catch(false),
    group: z.coerce.number().int().optional(),
    round: z.coerce.number().int().optional(),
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
  return <SheetPage matches={Array.from({ length: blank }, () => undefined)} />;
}

function MatchSheet({ matchId }: { matchId: number }) {
  const { data: match } = useSuspenseQuery(matchQuery(matchId));
  return <SheetPage matches={[match]} />;
}

function DivisionSheets({ divisionId }: { divisionId: number }) {
  const { all, group, round } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: matches } = useSuspenseQuery(divisionMatchesQuery(divisionId));
  const playable = matches.filter((m) => !m.match.done && m.player1 && m.player2);
  const groups = new Map(playable.flatMap((m) => (m.group ? [[String(m.group.id), m.group.name] as const] : [])));
  const rounds = [...new Set(playable.flatMap((m) => (m.group && m.match.round ? [m.match.round] : [])))].toSorted(
    (a, b) => a - b,
  );
  const open = playable
    .filter(
      (m) =>
        (all || !m.match.sheet_printed) &&
        (group === undefined || m.group?.id === group) &&
        (round === undefined || m.match.round === round),
    )
    .toSorted((a, b) => (a.match.round ?? 0) - (b.match.round ?? 0) || a.match.id - b.match.id);
  const pick = (key: "group" | "round") => (value: string) =>
    navigate({ search: (s) => ({ ...s, [key]: value === "all" ? undefined : Number(value) }), replace: true });
  return (
    <SheetPage
      matches={open}
      options={
        <>
          {groups.size > 1 && (
            <OptionSelect
              aria-label="Gruppe"
              options={{ all: "Alle Gruppen", ...Object.fromEntries(groups) }}
              value={group === undefined ? "all" : String(group)}
              onValueChange={pick("group")}
            />
          )}
          {rounds.length > 1 && (
            <OptionSelect
              aria-label="Runde"
              options={{ all: "Alle Runden", ...Object.fromEntries(rounds.map((r) => [String(r), `Runde ${r}`])) }}
              value={round === undefined ? "all" : String(round)}
              onValueChange={pick("round")}
            />
          )}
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
        </>
      }
    />
  );
}

function SheetPage({ matches, options }: { matches: (MatchDetails | undefined)[]; options?: ReactNode }) {
  // The print dialog does not tell whether it was cancelled, so the user is asked.
  const [unconfirmed, setUnconfirmed] = useState<number[]>([]);
  const print = () => {
    window.print();
    setUnconfirmed(matches.flatMap((m) => (m ? [m.match.id] : [])));
  };
  const markPrinted = useMutation({
    mutationFn: () => commands.markSheetsPrinted(unconfirmed),
    onSuccess: () => setUnconfirmed([]),
  });
  const [format, setFormat] = useSheetFormat();
  const { sheets, error } = useMatchSheets(matches, format);
  return (
    <div className="p-8 print:p-0">
      <div className="mb-6 flex items-center justify-between gap-4 print:hidden">
        <p className="text-sm text-muted-foreground">
          {matches.length ? `${matches.length} Schiedsrichterzettel` : "Keine offenen Spiele ohne gedruckten Zettel"}
        </p>
        <div className="flex items-center gap-4">
          {options}
          <OptionSelect options={sheetFormatLabels} value={format} onValueChange={setFormat} aria-label="Format" />
          <Button disabled={!sheets?.length} onClick={print}>
            <Printer />
            Drucken
          </Button>
        </div>
      </div>
      {unconfirmed.length > 0 && (
        <div
          role="status"
          className="sticky top-4 z-10 mb-6 flex items-center gap-4 rounded-lg border bg-popover p-4 shadow-md print:hidden"
        >
          <p className="mr-auto text-sm font-medium">Sind die Zettel gedruckt?</p>
          <Button variant="outline" onClick={() => setUnconfirmed([])}>
            Nein, abgebrochen
          </Button>
          <Button disabled={markPrinted.isPending} onClick={() => markPrinted.mutate()}>
            Ja, gedruckt
          </Button>
        </div>
      )}
      <div className="flex flex-col items-center gap-8 print:block">
        {sheets ? (
          <SheetPages sheets={sheets} format={format} />
        ) : error ? (
          <p role="alert" className="text-sm text-destructive">
            {errorMessage(error)}
          </p>
        ) : (
          <Skeleton className="h-96 w-full print:hidden" />
        )}
      </div>
    </div>
  );
}
