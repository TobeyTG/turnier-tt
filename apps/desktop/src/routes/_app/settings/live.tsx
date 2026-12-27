import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { LiveHallSections } from "@/features/settings/components/LiveHallSections";
import { LiveSection } from "@/features/settings/components/LiveSection";
import { tournamentQuery } from "@/queries";

export const Route = createFileRoute("/_app/settings/live")({
  staticData: { title: "Live" },
  component: LiveSettings,
});

function LiveSettings() {
  const { data: tournament } = useSuspenseQuery(tournamentQuery);
  return (
    // Another tournament starts without what was typed for the last one.
    <div key={tournament.uuid}>
      <LiveSection />
      {tournament.sync_data && <LiveHallSections />}
    </div>
  );
}
