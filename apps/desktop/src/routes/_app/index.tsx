import { useSuspenseQueries } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus, Trophy } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Progress } from "@/components/ui/progress";
import { labelOf, phases } from "@/features/divisions/labels";
import { divisionsQuery, finishedMatchesQuery, openMatchesQuery, participantsQuery, tournamentQuery } from "@/queries";
import { cn } from "@/utils/cn";

export const Route = createFileRoute("/_app/")({
  staticData: { title: "Übersicht" },
  loader: ({ context: { queryClient } }) => queryClient.query(finishedMatchesQuery),
  component: Dashboard,
});

function Dashboard() {
  const [{ data: tournament }, { data: divisions }, { data: open }, { data: finished }] = useSuspenseQueries({
    queries: [tournamentQuery, divisionsQuery, openMatchesQuery, finishedMatchesQuery],
  });
  const participants = useSuspenseQueries({ queries: divisions.map((d) => participantsQuery(d.id)) });
  const tables = tournament.table_number || 10;
  const busy = open.filter((m) => m.match.table_name).length;

  if (divisions.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Trophy />
          </EmptyMedia>
          <EmptyTitle>Willkommen bei Turnier-TT</EmptyTitle>
          <EmptyDescription>Leg die erste Spielklasse an, dann die Spieler.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button render={<Link to="/divisions/new" />}>
            <Plus />
            Spielklasse erstellen
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  return (
    <>
      <PageHeader title={tournament.name || "Turnier"} description={tournament.place ?? undefined} />
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Halle</CardTitle>
          <CardDescription>
            {busy} von {tables} Tischen belegt
          </CardDescription>
        </CardHeader>
        <CardContent className="flex gap-1">
          {Array.from({ length: tables }, (_, index) => (
            <Link
              key={index}
              to="/hall"
              className={cn(
                "h-3 flex-1 rounded-full bg-muted",
                open.some((m) => m.match.table_name === String(index + 1)) && "bg-primary",
              )}
              aria-label={`Tisch ${index + 1}`}
            />
          ))}
        </CardContent>
      </Card>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {divisions.map((division, index) => {
          const entries = participants[index].data;
          const present = entries.filter((p) => p.is_present).length;
          const mine = (list: typeof open) =>
            list.filter((m) => m.match.division_id === division.id && m.player1 && m.player2);
          const [waiting, done] = [mine(open), mine(finished)];
          const running = waiting.filter((m) => m.match.table_name).length;
          const total = waiting.length + done.length;
          const complete =
            (division.system === "groups" ? done.length > 0 : done.some((m) => !m.group)) &&
            !open.some((m) => m.match.division_id === division.id);
          return (
            <Link key={division.id} to="/divisions/$divisionId" params={{ divisionId: division.id }}>
              <Card className="h-full transition-shadow hover:ring-2 hover:ring-primary/40">
                <CardHeader>
                  <CardTitle>{division.name}</CardTitle>
                  <CardDescription className="flex gap-1">
                    <StatusBadge tone={running ? "primary" : division.phase && !complete ? "neutral" : "muted"}>
                      {complete ? "beendet" : division.phase ? labelOf(phases, division.phase) : "Vorbereitung"}
                    </StatusBadge>
                    {complete && !division.certificates_printed && (
                      <StatusBadge tone="warning">Urkunden fehlen</StatusBadge>
                    )}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-2 text-sm text-muted-foreground">
                  <span>
                    {entries.length} gemeldet · {present} anwesend
                  </span>
                  <Progress value={total ? (done.length / total) * 100 : 0} />
                  <span>
                    {waiting.length - running} offen · {running} laufen · {done.length} beendet
                  </span>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </>
  );
}
