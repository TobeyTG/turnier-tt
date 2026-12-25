import { useSuspenseQueries } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { labelOf, winSetsOptions } from "@/features/divisions/lib/labels";
import { divisionQuery, finishedMatchesQuery, openMatchesQuery, participantsQuery } from "@/queries";

export const Route = createFileRoute("/_app/divisions/$divisionId/")({
  loader: ({ context: { queryClient } }) => queryClient.query(finishedMatchesQuery),
  component: DivisionOverview,
});

function DivisionOverview() {
  const { divisionId } = Route.useParams();
  const [{ data: division }, { data: participants }, { data: open }, { data: finished }] = useSuspenseQueries({
    queries: [divisionQuery(divisionId), participantsQuery(divisionId), openMatchesQuery, finishedMatchesQuery],
  });
  const mine = (list: typeof open) => list.filter((m) => m.match.division_id === divisionId);
  const [openMatches, finishedMatches] = [mine(open), mine(finished)];
  const total = openMatches.length + finishedMatches.length;
  const running = openMatches.filter((m) => m.match.table_name).length;
  const present = participants.filter((p) => p.is_present).length;
  const next =
    division.system === "cup"
      ? { to: "/divisions/$divisionId/cup", label: "Zum Cup" }
      : division.system === "ko" || division.system === "double_ko" || division.phase === "ko"
        ? { to: "/divisions/$divisionId/ko", label: "Zum KO-Baum" }
        : division.phase === "group"
          ? { to: "/divisions/$divisionId/groups", label: "Zu den Gruppen" }
          : { to: "/divisions/$divisionId/groups", label: "Gruppen einrichten" };

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Card>
        <CardHeader>
          <CardDescription>Teilnehmer</CardDescription>
          <CardTitle className="text-3xl tabular-nums">{participants.length}</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">{present} anwesend</CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardDescription>Spiele</CardDescription>
          <CardTitle className="text-3xl tabular-nums">
            {finishedMatches.length}/{total}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 text-sm text-muted-foreground">
          <Progress value={total ? (finishedMatches.length / total) * 100 : 0} />
          {running} laufen gerade
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardDescription>Modus</CardDescription>
          <CardTitle>{labelOf(winSetsOptions, String(division.win_sets ?? 3))}</CardTitle>
        </CardHeader>
        <CardContent>
          <Button render={<Link to={next.to} params={{ divisionId }} />}>{next.label}</Button>
        </CardContent>
      </Card>
    </div>
  );
}
