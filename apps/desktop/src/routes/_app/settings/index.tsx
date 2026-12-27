import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { TournamentSection } from "@/features/settings/components/TournamentSection";
import { tournamentQuery } from "@/queries";

export const Route = createFileRoute("/_app/settings/")({
  staticData: { title: "Turnier" },
  component: TournamentSettings,
});

function TournamentSettings() {
  const { data: tournament } = useSuspenseQuery(tournamentQuery);
  return (
    // Another tournament, e.g. from a restored backup, starts without what was typed for the last one.
    <div key={tournament.uuid}>
      <TournamentSection />
    </div>
  );
}
