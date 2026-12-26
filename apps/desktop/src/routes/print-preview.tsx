import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { commands } from "@/bindings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { OptionSelect } from "@/components/OptionSelect";
import { Certificate } from "@/features/print/components/Certificate";
import { SheetPages, WideSheet } from "@/features/print/components/ScoreSheet";
import { SheetDrawing } from "@/features/print/components/SheetDrawing";
import { useSheetFormat } from "@/features/print/hooks/useSheetFormat";
import { type SheetFormat, sheetFormats } from "@/features/print/lib/sheetFormat";
import { divisionsQuery, sheetTemplatesQuery } from "@/queries";
import type { MatchDetails } from "@/types/db";

export const Route = createFileRoute("/print-preview")({
  component: PrintPreview,
});

const player = (id: number, first_name: string, last_name: string, club: string) =>
  ({ id, first_name, last_name, club, ttr: 1500 }) as MatchDetails["player1"];

const sample = {
  match: { id: 101, round: 1, match_type: "group", place: null, third_place: false },
  player1: player(1, "Lena", "Hoffmann", "TTC Lich"),
  player2: player(2, "Mia", "Schulz", "TSV Pohlheim"),
  partner1: null,
  partner2: null,
  group: { id: 1, name: "A" },
  division: { id: 1, name: "Jungen U15" },
  sets: [],
} as unknown as MatchDetails;

function PrintPreview() {
  const [format, setFormat] = useSheetFormat();
  const { data: templates } = useSuspenseQuery(sheetTemplatesQuery);
  const { data: divisions } = useSuspenseQuery(divisionsQuery);
  const [divisionId, setDivisionId] = useState(divisions[0] ? String(divisions[0].id) : undefined);

  return (
    <div className="min-h-screen bg-muted/50 p-8">
      <header className="mb-8">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">Druckvorschau</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Alles, was Turnier-TT druckt, mit Beispieldaten. In Originalgröße.
        </p>
      </header>

      <section className="mb-12">
        <h2 className="mb-1 font-heading text-lg font-semibold">Schiedsrichterzettel</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          Das Format gilt für diesen Rechner. Der Druck bei Aufruf am Tisch nutzt immer den schmalen A6-Zettel.
        </p>
        <div className="flex flex-wrap items-start gap-8">
          {(Object.keys(sheetFormats) as SheetFormat[]).map((key) => {
            const { label, perPage, compact } = sheetFormats[key];
            const filled = compact ? <SheetDrawing sheet={templates.sample} /> : <WideSheet match={sample} />;
            const blank = compact ? <SheetDrawing sheet={templates.blank} /> : <WideSheet match={undefined} />;
            const sheets = Array.from({ length: perPage }, (_, index) =>
              index > 0 && index === perPage - 1 ? blank : filled,
            );
            return (
              <figure key={key} className="flex flex-col gap-3">
                <figcaption className="flex h-8 items-center gap-2 text-sm font-medium">
                  {label}
                  {format === key ? (
                    <Badge>Verwendet</Badge>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => setFormat(key)}>
                      Verwenden
                    </Button>
                  )}
                </figcaption>
                <div>
                  <SheetPages sheets={sheets} format={key} />
                </div>
              </figure>
            );
          })}
        </div>
      </section>

      <section className="mb-12">
        <h2 className="mb-4 font-heading text-lg font-semibold">Urkunde</h2>
        <div className="w-fit">
          <Certificate
            tournament={{ name: "Kreisjugendmeisterschaften", place: "Lich" }}
            division={{ name: "Jungen U15", date: "2026-03-14" }}
            place={1}
            player={{ first_name: "Lena", last_name: "Hoffmann", club: "TTC Lich" }}
          />
        </div>
      </section>

      <section>
        <div className="mb-4 flex flex-wrap items-center gap-4">
          <h2 className="font-heading text-lg font-semibold">Aushang einer Spielklasse</h2>
          {divisionId && (
            <OptionSelect
              options={Object.fromEntries(divisions.map((d) => [String(d.id), d.name]))}
              value={divisionId}
              onValueChange={setDivisionId}
              aria-label="Spielklasse"
            />
          )}
          {divisionId && (
            <Button
              variant="outline"
              onClick={() => commands.createWindow(`/print/${divisionId}`, `print-${divisionId}`, "Druck – Aushang")}
            >
              Aushang öffnen
            </Button>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          Teilnehmer, Gruppen mit Spielplan und KO-Baum einer echten Spielklasse.
          {!divisionId && " Erscheint, sobald es eine Spielklasse gibt."}
        </p>
      </section>
    </div>
  );
}
