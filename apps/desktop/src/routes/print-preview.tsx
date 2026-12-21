import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { commands } from "@/bindings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { OptionSelect } from "@/components/OptionSelect";
import { Certificate } from "@/features/print/Certificate";
import { SheetPages } from "@/features/print/ScoreSheet";
import { type SheetFormat, sheetFormats, useSheetFormat } from "@/features/print/sheetFormat";
import { divisionsQuery } from "@/queries";
import type { MatchDetails } from "@/types/db";

export const Route = createFileRoute("/print-preview")({
  component: PrintPreview,
});

const player = (id: number, first_name: string, last_name: string, club: string) =>
  ({ id, first_name, last_name, club, ttr: 1500 }) as MatchDetails["player1"];

/** Made-up matches, so every printout can be looked at before the tournament has data. */
const sample = [
  [player(1, "Lena", "Hoffmann", "TTC Lich"), player(2, "Mia", "Schulz", "TSV Pohlheim")],
  [player(3, "Jonas", "Weber", "SV Gießen"), player(4, "Paul", "Becker", "TTC Lich")],
  [player(5, "Emma", "Wagner", "TV Grünberg"), player(6, "Noah", "Fischer", "TSV Pohlheim")],
].map(
  ([player1, player2], index) =>
    ({
      match: { id: 101 + index, round: 1, match_type: "group", place: null, third_place: false },
      player1,
      player2,
      partner1: null,
      partner2: null,
      group: { id: 1, name: "A" },
      division: { id: 1, name: "Jungen U15" },
      sets: [],
    }) as unknown as MatchDetails,
);

/** Every printout of the app with sample data, each paper format of the score sheets side by side. */
function PrintPreview() {
  const [format, setFormat] = useSheetFormat();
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
          Das Format gilt für diesen Rechner. Der Druck bei Aufruf am Tisch (Windows) nutzt immer einen eigenen
          A6-Zettel; den zeigt der Testdruck in den Einstellungen.
        </p>
        <div className="flex flex-wrap items-start gap-8">
          {(Object.keys(sheetFormats) as SheetFormat[]).map((key) => {
            const { label, perPage } = sheetFormats[key];
            const sheets = perPage === 1 ? [sample[0]] : [...sample.slice(0, perPage - 1), undefined];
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
