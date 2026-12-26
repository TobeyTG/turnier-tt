import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Move } from "lucide-react";
import { z } from "zod";
import { commands, type KoDrawMode } from "@/bindings";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";
import { Bracket } from "@/features/ko/components/Bracket";
import { BracketEditor } from "@/features/ko/components/BracketEditor";
import { KoEntrants } from "@/features/ko/components/KoEntrants";
import { Placements } from "@/features/ko/components/Placements";
import { ResultDialog } from "@/features/matches/components/ResultDialog";
import { impactOf, impactText } from "@/features/matches/lib/impact";
import { koEditingQuery, koEntrantsQuery, koMatchesQuery } from "@/queries";
import { confirm } from "@/utils/confirm";

export const Route = createFileRoute("/_app/divisions/$divisionId/ko")({
  staticData: { title: "KO" },
  validateSearch: z.object({ match: z.number().optional(), edit: z.boolean().optional() }),
  loader: ({ context: { queryClient }, params: { divisionId } }) =>
    Promise.all([
      queryClient.query(koMatchesQuery(divisionId)),
      queryClient.query(koEntrantsQuery(divisionId)),
      queryClient.query(koEditingQuery(divisionId)),
    ]),
  component: KoPage,
});

function KoPage() {
  const { divisionId } = Route.useParams();
  const { match, edit = false } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: ko } = useSuspenseQuery(koMatchesQuery(divisionId));
  const { data: state } = useSuspenseQuery(koEditingQuery(divisionId));
  const drawn = ko.length > 0;
  const editing = drawn && (edit || state.setting);
  const impact = impactText(impactOf(ko));
  const draw = useMutation({
    mutationFn: async (mode: KoDrawMode) => {
      const replace =
        drawn &&
        (await confirm({
          title: mode === "empty" ? "Leeren Baum anlegen?" : "KO neu auslosen?",
          description: `Der bestehende KO-Baum wird ersetzt. ${impact}`,
          confirmLabel: mode === "empty" ? "Leeren Baum anlegen" : "Neu auslosen",
        }));
      if (!drawn || replace) await commands.drawKo(divisionId, mode);
    },
  });
  const remove = useMutation({ mutationFn: () => commands.deleteKo(divisionId) });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant={drawn ? "outline" : "default"} onClick={() => draw.mutate("seeded")} disabled={draw.isPending}>
          {drawn ? "Neu auslosen (gesetzt)" : "KO auslosen (gesetzt)"}
        </Button>
        <Button variant="outline" onClick={() => draw.mutate("random")} disabled={draw.isPending}>
          {drawn ? "Neu auslosen (zufällig)" : "KO auslosen (zufällig)"}
        </Button>
        <Button variant="outline" onClick={() => draw.mutate("empty")} disabled={draw.isPending}>
          Leeren Baum anlegen
        </Button>
        <ConfirmButton
          disabled={!drawn}
          title="KO-Baum löschen?"
          description={impact || "Der leere KO-Baum wird entfernt."}
          confirmLabel="KO-Baum löschen"
          onConfirm={() => remove.mutate()}
        >
          KO-Baum löschen
        </ConfirmButton>
        {drawn && !state.setting && (
          <Toggle
            variant="outline"
            className="ml-auto"
            pressed={edit}
            disabled={!edit && !state.editable}
            onPressedChange={(on) => navigate({ search: { edit: on || undefined }, replace: true })}
          >
            <Move />
            Bearbeiten
          </Toggle>
        )}
      </div>
      {editing && !state.setting && (
        <p className="text-sm text-muted-foreground">
          Zieh einen Spieler der ersten Runde auf einen anderen, dann tauschen beide den Platz. Auf ein Freilos geht das
          auch.
        </p>
      )}
      <div className="flex items-start gap-6">
        {editing ? (
          <BracketEditor divisionId={divisionId} />
        ) : (
          <>
            <div className="min-w-0 flex-1">
              <Bracket divisionId={divisionId} onMatchClick={(id) => navigate({ search: { match: id } })} />
              <div className="mt-8 max-w-md">
                <Placements ko={ko} />
              </div>
            </div>
            <KoEntrants divisionId={divisionId} />
          </>
        )}
      </div>
      <ResultDialog matchId={match} onClose={() => navigate({ search: {} })} />
    </div>
  );
}
