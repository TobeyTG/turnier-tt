import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { renderSVG } from "uqr";
import { commands } from "@/bindings";
import { Button } from "@/components/ui/button";
import { tournamentQuery } from "@/queries";

/** A notice for the hall: scan the code for results, the tables and your own matches. */
export const Route = createFileRoute("/live-poster")({
  component: LivePoster,
});

function LivePoster() {
  const { data: tournament } = useSuspenseQuery(tournamentQuery);
  const { data: reportUrl } = useSuspenseQuery({ queryKey: ["report-url"], queryFn: () => commands.reportUrl() });
  const url = reportUrl?.replace(/\/melden$/, "");

  return (
    <div className="p-8 print:p-0">
      <div className="mb-6 flex justify-end print:hidden">
        <Button disabled={!url} onClick={() => window.print()}>
          <Printer />
          Drucken
        </Button>
      </div>
      {url ? (
        <article className="mx-auto flex aspect-[1/1.414] max-w-xl flex-col items-center justify-center gap-8 border p-12 text-center text-black print:max-w-none print:border-0">
          <p className="text-xl">{tournament.name}</p>
          <h1 className="font-heading text-5xl font-semibold">Live-Ergebnisse</h1>
          <p className="text-xl">Tabellen, KO-Bäume und deine Spiele auf dem Handy</p>
          <div
            aria-label="QR-Code"
            className="w-2/3 [&>svg]:h-auto [&>svg]:w-full"
            dangerouslySetInnerHTML={{ __html: renderSVG(url, { border: 0 }) }}
          />
          <p className="text-sm break-all">{url}</p>
        </article>
      ) : (
        <p className="text-center text-muted-foreground">Kein Turnier-TT Live eingerichtet.</p>
      )}
    </div>
  );
}
