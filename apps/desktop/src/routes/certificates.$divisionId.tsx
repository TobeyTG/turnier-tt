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
import { useCertificateLayout } from "@/features/print/certificateLayout";
import { OptionSelect } from "@/components/OptionSelect";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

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
  const [layout, setLayout] = useCertificateLayout();
  const upTo = layout.places;
  // Groups only: the places of a single group, once it is played out.
  const single = division.system === "groups" && groups.length === 1 && matches.every((m) => m.match.done);
  const { data: table = [] } = useQuery({ ...standingsQuery(groups[0]?.id ?? 0), enabled: single });
  const ranked: { place: number; players: Named[] }[] = single
    ? table.slice(0, upTo).map((row) => ({
        place: row.position,
        players: row.partner ? [row.player, row.partner] : [row.player],
      }))
    : division.system === "cup"
      ? cup.round === cup.rounds && !cup.round_open
        ? cup.standings.slice(0, upTo).map((row) => ({
            place: row.standing.position,
            players: row.partner ? [row.player, row.partner] : [row.player],
          }))
        : []
      : placements(ko)
          .filter((p) => p.place <= upTo)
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
      <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm print:hidden">
        <OptionSelect
          aria-label="Urkunden bis Platz"
          options={{
            "1": "Nur Platz 1",
            "2": "Bis Platz 2",
            "3": "Bis Platz 3",
            "4": "Bis Platz 4",
            "8": "Bis Platz 8",
          }}
          value={String(upTo)}
          onValueChange={(value) => setLayout({ places: Number(value) })}
        />
        <Label className="flex items-center gap-2 font-normal">
          Überschrift
          <Input
            className="w-40"
            value={layout.title}
            disabled={layout.preprinted}
            onChange={(e) => setLayout({ title: e.target.value })}
          />
        </Label>
        <Label className="flex items-center gap-2 font-normal">
          <Switch checked={layout.preprinted} onCheckedChange={(preprinted) => setLayout({ preprinted })} />
          Vordruck (nur die Spielerzeilen)
        </Label>
        <Label className="flex items-center gap-2 font-normal">
          Abstand oben
          <Input
            type="number"
            min={0}
            max={200}
            className="w-20"
            value={layout.top}
            onChange={(e) => setLayout({ top: Math.max(0, Number(e.target.value) || 0) })}
          />
          mm
        </Label>
      </div>
      {sheets.map(({ place, player }, index) => (
        <Certificate
          key={index}
          tournament={tournament}
          division={division}
          place={place}
          player={player}
          layout={layout}
        />
      ))}
    </div>
  );
}
