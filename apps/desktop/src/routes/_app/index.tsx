import { useSuspenseQueries } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, CircleCheck } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { labelOf, phases } from "@/features/divisions/labels";
import { divisionsQuery, finishedMatchesQuery, openMatchesQuery, participantsQuery, tournamentQuery } from "@/queries";
import { cn } from "@/utils/cn";

export const Route = createFileRoute("/_app/")({
  staticData: { title: "Übersicht" },
  loader: async ({ context: { queryClient } }) => {
    const divisions = await queryClient.query(divisionsQuery);
    await Promise.all([
      queryClient.query(finishedMatchesQuery),
      ...divisions.map((d) => queryClient.query(participantsQuery(d.id))),
    ]);
  },
  component: Dashboard,
});

function Dashboard() {
  const [{ data: tournament }, { data: divisions }, { data: open }, { data: finished }] = useSuspenseQueries({
    queries: [tournamentQuery, divisionsQuery, openMatchesQuery, finishedMatchesQuery],
  });
  const participants = useSuspenseQueries({ queries: divisions.map((d) => participantsQuery(d.id)) });
  const tables = tournament.table_number || 10;
  const busy = open.filter((m) => m.match.table_name).length;

  const started = (id: number) => [...open, ...finished].some((m) => m.match.division_id === id);
  const undrawn = divisions.find((d) => !started(d.id));
  const steps: Step[] = [
    { label: "Turnier benennen", hint: "Name, Ort und Tische", done: !!tournament.name.trim(), to: "/settings" },
    {
      label: "Spielklassen anlegen",
      hint: "Oder gleich die click-TT-Datei unter Spieler importieren",
      done: divisions.length > 0,
      to: "/divisions/new",
    },
    {
      label: "Spieler melden",
      hint: "Jede Spielklasse braucht mindestens zwei",
      done: divisions.length > 0 && participants.every((p) => p.data.length >= 2),
      to: "/players",
    },
    {
      label: "Erste Spielklasse auslosen",
      hint: "Vorher die Anwesenden abhaken",
      done: divisions.length > 0 && !undrawn,
      ...(undrawn ? { to: "/divisions/$divisionId", divisionId: undrawn.id } : { to: "/divisions" }),
    },
  ];
  const setupDone = divisions.some((d) => started(d.id));

  return (
    <>
      <PageHeader title={tournament.name || "Willkommen bei Turnier-TT"} description={tournament.place ?? undefined} />
      {!setupDone && <SetupSteps steps={steps} />}
      {divisions.length > 0 && (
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
      )}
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

type Step = { label: string; hint: string; done: boolean } & (
  | { to: "/settings" | "/divisions/new" | "/players" | "/divisions" }
  | { to: "/divisions/$divisionId"; divisionId: number }
);

function SetupSteps({ steps }: { steps: Step[] }) {
  const next = steps.findIndex((step) => !step.done);
  return (
    <section className="mb-8" aria-label="Erste Schritte">
      <h2 className="mb-3 text-sm font-medium text-muted-foreground">Erste Schritte</h2>
      <ol className="flex flex-col divide-y rounded-xl border">
        {steps.map((step, index) => (
          <li key={step.label}>
            <Link
              to={step.to}
              params={"divisionId" in step ? { divisionId: step.divisionId } : undefined}
              className="flex items-center gap-3 px-4 py-3 hover:bg-muted/50"
            >
              {step.done ? (
                <CircleCheck className="size-5 shrink-0 text-primary" aria-label="erledigt" />
              ) : (
                <span
                  className={cn(
                    "flex size-5 shrink-0 items-center justify-center rounded-full border text-xs",
                    index === next && "border-primary text-primary",
                  )}
                >
                  {index + 1}
                </span>
              )}
              <span className="flex flex-col">
                <span className={cn("text-sm font-medium", step.done && "text-muted-foreground line-through")}>
                  {step.label}
                </span>
                <span className="text-xs text-muted-foreground">{step.hint}</span>
              </span>
              {index === next && <ChevronRight className="ml-auto size-4 text-primary" />}
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
