import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { commands, type KoDrawMode } from "@/bindings";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Button } from "@/components/ui/button";
import { Bracket } from "@/features/ko/components/Bracket";
import { KoEntrants } from "@/features/ko/components/KoEntrants";
import { Placements } from "@/features/ko/components/Placements";
import { ResultDialog } from "@/features/matches/components/ResultDialog";
import { impactOf, impactText } from "@/features/matches/lib/impact";
import { koEntrantsQuery, koMatchesQuery } from "@/queries";
import { confirm } from "@/utils/confirm";

export const Route = createFileRoute("/_app/divisions/$divisionId/ko")({
  staticData: { title: "KO" },
  validateSearch: z.object({ match: z.number().optional() }),
  loader: ({ context: { queryClient }, params: { divisionId } }) =>
    Promise.all([queryClient.query(koMatchesQuery(divisionId)), queryClient.query(koEntrantsQuery(divisionId))]),
  component: KoPage,
});

function KoPage() {
  const { divisionId } = Route.useParams();
  const { match } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: ko } = useSuspenseQuery(koMatchesQuery(divisionId));
  const impact = impactText(impactOf(ko));
  const draw = useMutation({
    mutationFn: async (mode: KoDrawMode) => {
      const replace =
        ko.length > 0 &&
        (await confirm({
          title: "KO neu auslosen?",
          description: `Der bestehende KO-Baum wird ersetzt. ${impact}`,
          confirmLabel: "Neu auslosen",
        }));
      if (ko.length === 0 || replace) await commands.drawKo(divisionId, mode);
    },
  });
  const remove = useMutation({ mutationFn: () => commands.deleteKo(divisionId) });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => draw.mutate("seeded")} disabled={draw.isPending}>
          KO auslosen (gesetzt)
        </Button>
        <Button variant="outline" onClick={() => draw.mutate("random")} disabled={draw.isPending}>
          KO auslosen (zufällig)
        </Button>
        <ConfirmButton
          disabled={ko.length === 0}
          title="KO-Baum löschen?"
          description={impact || "Der leere KO-Baum wird entfernt."}
          confirmLabel="KO-Baum löschen"
          onConfirm={() => remove.mutate()}
        >
          KO-Baum löschen
        </ConfirmButton>
      </div>
      <div className="flex items-start gap-6">
        <div className="min-w-0 flex-1">
          <Bracket divisionId={divisionId} onMatchClick={(id) => navigate({ search: { match: id } })} />
          <div className="mt-8 max-w-md">
            <Placements ko={ko} />
          </div>
        </div>
        <KoEntrants divisionId={divisionId} />
      </div>
      <ResultDialog matchId={match} onClose={() => navigate({ search: {} })} />
    </div>
  );
}
