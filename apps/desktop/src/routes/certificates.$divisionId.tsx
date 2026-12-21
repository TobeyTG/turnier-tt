import { useQuery, useSuspenseQueries } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { z } from "zod";
import { commands } from "@/bindings";
import { Button } from "@/components/ui/button";
import { placements } from "@/features/ko/placements";
import {
  cupQuery,
  divisionMatchesQuery,
  divisionQuery,
  groupsQuery,
  koMatchesQuery,
  standingsQuery,
  tournamentQuery,
} from "@/queries";
import { Certificate } from "@/features/print/Certificate";

export const Route = createFileRoute("/certificates/$divisionId")({
  params: {
    parse: (params) => ({ divisionId: z.coerce.number().int().parse(params.divisionId) }),
    stringify: ({ divisionId }) => ({ divisionId: String(divisionId) }),
  },
  component: Certificates,
});

type Named = { first_name: string; last_name: string; club: string | null };

function Certificates() {
  const { divisionId } = Route.useParams();
  const [{ data: tournament }, { data: division }, { data: ko }, { data: cup }, { data: groups }, { data: matches }] =
    useSuspenseQueries({
      queries: [
        tournamentQuery,
        divisionQuery(divisionId),
        koMatchesQuery(divisionId),
        cupQuery(divisionId),
        groupsQuery(divisionId),
        divisionMatchesQuery(divisionId),
      ],
    });
  // Groups only: the places of a single group, once it is played out.
  const single = division.system === "groups" && groups.length === 1 && matches.every((m) => m.match.done);
  const { data: table = [] } = useQuery({ ...standingsQuery(groups[0]?.id ?? 0), enabled: single });
  const ranked: { place: number; players: Named[] }[] = single
    ? table.slice(0, 4).map((row) => ({
        place: row.position,
        players: row.partner ? [row.player, row.partner] : [row.player],
      }))
    : division.system === "cup"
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
        <Certificate key={index} tournament={tournament} division={division} place={place} player={player} />
      ))}
    </div>
  );
}
