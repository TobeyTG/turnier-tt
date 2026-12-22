import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { renderSVG } from "uqr";
import { commands } from "@/bindings";
import { Button } from "@/components/ui/button";
import { individualPlayersQuery, tournamentQuery } from "@/queries";

export const Route = createFileRoute("/pins-print")({
  component: PrintPins,
});

function PrintPins() {
  const { data: tournament } = useSuspenseQuery(tournamentQuery);
  const { data: players } = useSuspenseQuery(individualPlayersQuery);
  const { data: url } = useSuspenseQuery({ queryKey: ["report-url"], queryFn: () => commands.reportUrl() });
  const sorted = players.toSorted((a, b) => a.last_name.localeCompare(b.last_name, "de"));

  return (
    <div className="p-8 text-sm print:p-0">
      <header className="mb-6 flex items-start justify-between gap-4 print:hidden">
        <div>
          <h1 className="font-heading text-2xl font-semibold">PIN-Zettel · {tournament.name}</h1>
          <p className="text-muted-foreground">
            Ausschneiden und bei der Anmeldung austeilen. Wer den Code scannt, ist gleich angemeldet.
          </p>
          {!url && (
            <p className="mt-1 text-destructive">Kein Turnier-TT Live eingerichtet: Die Zettel haben keinen Code.</p>
          )}
        </div>
        <Button onClick={() => window.print()}>
          <Printer />
          Drucken
        </Button>
      </header>
      <div className="grid grid-cols-3 border-t border-l border-dashed">
        {sorted.map((player) => (
          <div
            key={player.id}
            data-testid="pin-slip"
            className="flex break-inside-avoid items-center gap-3 border-r border-b border-dashed p-3"
          >
            {url && player.pin && (
              <div
                className="size-24 shrink-0 [&>svg]:size-full"
                // renderSVG builds the markup itself from the URL; nothing user-typed goes in unescaped.
                dangerouslySetInnerHTML={{ __html: renderSVG(`${url}?pin=${player.pin}`, { border: 0 }) }}
              />
            )}
            <div className="min-w-0">
              <div className="truncate font-medium">
                {player.first_name} {player.last_name}
              </div>
              <div className="font-mono text-2xl font-semibold tracking-widest">{player.pin}</div>
              <div className="text-xs text-muted-foreground">Ergebnis nach dem Spiel per Handy melden</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
