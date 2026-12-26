import { useSuspenseQueries, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { GroupStandings } from "@/features/groups/components/GroupStandings";
import { Bracket } from "@/features/ko/components/Bracket";
import { CupTable } from "@/features/cup/components/CupTable";
import { Placements } from "@/features/ko/components/Placements";
import { setScore } from "@/features/matches/lib/status";
import {
  cupQuery,
  divisionMatchesQuery,
  divisionQuery,
  groupsQuery,
  koEntrantsQuery,
  koMatchesQuery,
  participantsQuery,
  standingsQuery,
} from "@/queries";
import type { Group, MatchDetails } from "@/types/db";
import { entryMeta, formatDate, groupLabel, playerName } from "@/utils/format";

export const Route = createFileRoute("/print/$divisionId")({
  params: {
    parse: (params) => ({ divisionId: z.coerce.number().int().parse(params.divisionId) }),
    stringify: ({ divisionId }) => ({ divisionId: String(divisionId) }),
  },
  loader: async ({ context: { queryClient }, params: { divisionId } }) => {
    const groups = await queryClient.query(groupsQuery(divisionId));
    await Promise.all([
      queryClient.query(divisionQuery(divisionId)),
      queryClient.query(participantsQuery(divisionId)),
      queryClient.query(koMatchesQuery(divisionId)),
      queryClient.query(koEntrantsQuery(divisionId)),
      queryClient.query(divisionMatchesQuery(divisionId)),
      queryClient.query(cupQuery(divisionId)),
      ...groups.map((group) => queryClient.query(standingsQuery(group.id))),
    ]);
  },
  component: PrintDivision,
});

function PrintDivision() {
  const { divisionId } = Route.useParams();
  const [{ data: division }, { data: participants }, { data: groups }, { data: ko }, { data: matches }, { data: cup }] =
    useSuspenseQueries({
      queries: [
        divisionQuery(divisionId),
        participantsQuery(divisionId),
        groupsQuery(divisionId),
        koMatchesQuery(divisionId),
        divisionMatchesQuery(divisionId),
        cupQuery(divisionId),
      ],
    });
  const standings = useSuspenseQueries({ queries: groups.map((group) => standingsQuery(group.id)) });

  return (
    <div className="mx-auto max-w-4xl p-8 text-sm print:max-w-none print:p-0">
      {/* Like MKTT: a group of 10 or more gets a landscape page, its table is too wide otherwise. */}
      <style>{"@page landscape { size: A4 landscape; }"}</style>
      <header className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-semibold">{division.name}</h1>
          <p className="text-muted-foreground">
            {formatDate(division.date)} · {participants.length} Teilnehmer
          </p>
        </div>
        <Button className="print:hidden" onClick={() => window.print()}>
          <Printer />
          Drucken
        </Button>
      </header>

      <div className="mb-8">
        <Placements ko={ko} />
      </div>

      <section>
        <h2 className="mb-2 font-heading text-lg font-semibold">Teilnehmer</h2>
        <table className="w-full tabular-nums">
          <thead className="text-left text-xs text-muted-foreground">
            <tr>
              <th className="py-1 font-normal">Setzplatz</th>
              <th className="py-1 font-normal">Name</th>
              <th className="py-1 font-normal">Verein · TTR</th>
            </tr>
          </thead>
          <tbody>
            {participants.map((p) => (
              <tr key={p.player.id} className="border-t">
                <td className="py-1">{p.set_position ?? ""}</td>
                <td className="py-1 font-medium">{playerName(p.player, p.partner)}</td>
                <td className="py-1">{entryMeta(p.player, p.partner)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {division.system === "cup" && cup.round > 0 && (
        <section className="mt-8 print:break-before-page">
          <h2 className="mb-2 font-heading text-lg font-semibold">
            Cup nach Runde {cup.round} von {cup.rounds}
          </h2>
          <CupTable rows={cup.standings} />
        </section>
      )}

      {groups.map((group, index) => (
        <section
          key={group.id}
          data-landscape={standings[index].data.length >= 10 || undefined}
          className="mt-8 break-inside-avoid data-landscape:[page:landscape] print:break-before-page"
        >
          <GroupStandings group={group} qualifying={division.qualifying_places ?? 0} />
          <MatchPlan group={group} matches={matches.filter((m) => m.group?.id === group.id)} />
        </section>
      ))}

      {ko.length > 0 && (
        <section className="mt-8 [page:landscape] print:break-before-page">
          <h2 className="mb-4 font-heading text-lg font-semibold">KO-Runde</h2>
          {/* A bracket of 32 or more is too wide even in landscape: shrink it onto the one page. */}
          <div className={ko.length > 15 ? "print:[zoom:0.6]" : undefined}>
            <Bracket divisionId={divisionId} />
          </div>
        </section>
      )}
    </div>
  );
}

function MatchPlan({ group, matches }: { group: Group; matches: MatchDetails[] }) {
  const { data: standings } = useSuspenseQuery(standingsQuery(group.id));
  if (standings.length === 0) return null;
  return (
    <table className="mt-4 w-full tabular-nums" aria-label={`Spielplan ${groupLabel(group.name)}`}>
      <tbody>
        {matches
          .toSorted((a, b) => (a.match.round ?? 0) - (b.match.round ?? 0) || a.match.id - b.match.id)
          .map((m) => (
            <tr key={m.match.id} className="border-t">
              <td className="w-16 py-1 text-muted-foreground">R{m.match.round}</td>
              <td className="py-1">
                {playerName(m.player1, m.partner1)} – {playerName(m.player2, m.partner2)}
              </td>
              <td className="w-24 py-1 text-right">{m.match.done ? setScore(m) : ""}</td>
            </tr>
          ))}
      </tbody>
    </table>
  );
}
