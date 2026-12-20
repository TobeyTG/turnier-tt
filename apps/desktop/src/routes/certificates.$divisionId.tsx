import { useSuspenseQueries } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { z } from "zod";
import { commands } from "@/bindings";
import { Button } from "@/components/ui/button";
import { placements } from "@/features/ko/placements";
import { cupQuery, divisionQuery, koMatchesQuery, tournamentQuery } from "@/queries";
import { formatDate } from "@/utils/format";

export const Route = createFileRoute("/certificates/$divisionId")({
  params: {
    parse: (params) => ({ divisionId: z.coerce.number().int().parse(params.divisionId) }),
    stringify: ({ divisionId }) => ({ divisionId: String(divisionId) }),
  },
  component: Certificates,
});

type Named = { first_name: string; last_name: string; club: string | null };

/** One certificate per sheet for every decided place 1–4; both players of a pair get their own. */
function Certificates() {
  const { divisionId } = Route.useParams();
  const [{ data: tournament }, { data: division }, { data: ko }, { data: cup }] = useSuspenseQueries({
    queries: [tournamentQuery, divisionQuery(divisionId), koMatchesQuery(divisionId), cupQuery(divisionId)],
  });
  const ranked: { place: number; players: Named[] }[] = division.cup_system
    ? cup.round === cup.rounds && !cup.round_open
      ? cup.standings.slice(0, 4).map((row) => ({
          place: row.standing.position,
          players: row.partner ? [row.player, row.partner] : [row.player],
        }))
      : []
    : placements(ko)
        .filter((p) => p.place <= 4)
        .map((p) => ({ place: p.place, players: p.partner ? [p.player, p.partner] : [p.player] }));
  const sheets = ranked.flatMap(({ place, players }) => players.map((player) => ({ place, player })));

  return (
    <div className="p-8 print:p-0">
      <div className="mb-6 flex items-center justify-between gap-4 print:hidden">
        <p className="text-sm text-muted-foreground">
          {sheets.length
            ? `${sheets.length} Urkunden für ${division.name}`
            : "Noch keine Plätze entschieden: erst nach dem Finale bzw. der letzten Cup-Runde."}
        </p>
        <Button
          disabled={!sheets.length}
          onClick={async () => {
            await commands.markCertificatesPrinted(division.id);
            window.print();
          }}
        >
          <Printer />
          Drucken
        </Button>
      </div>
      {sheets.map(({ place, player }, index) => (
        <article
          key={index}
          aria-label="Urkunde"
          className="mx-auto mb-8 flex aspect-[1/1.414] max-w-xl break-after-page flex-col items-center justify-center gap-6 border p-12 text-center print:mb-0 print:max-w-none print:border-0"
        >
          <p className="text-lg text-muted-foreground">{tournament.name}</p>
          <h1 className="font-heading text-5xl font-semibold tracking-wide">Urkunde</h1>
          <p className="text-3xl font-semibold">
            {player.first_name} {player.last_name}
          </p>
          {player.club && <p className="text-lg">{player.club}</p>}
          <p className="text-lg">belegte in der Spielklasse</p>
          <p className="text-2xl font-semibold">{division.name}</p>
          <p className="text-lg">den</p>
          <p className="font-heading text-6xl font-semibold">{place}. Platz</p>
          <p className="mt-8 text-muted-foreground">
            {[tournament.place, formatDate(division.date)].filter(Boolean).join(", ")}
          </p>
        </article>
      ))}
    </div>
  );
}
