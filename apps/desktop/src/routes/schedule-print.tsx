import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScheduleView } from "@/features/schedule/Schedule";
import { formatTime } from "@/features/schedule/useForecast";
import { useNow } from "@/hooks/useNow";
import { tournamentQuery } from "@/queries";

export const Route = createFileRoute("/schedule-print")({
  component: PrintSchedule,
});

function PrintSchedule() {
  const { data: tournament } = useSuspenseQuery(tournamentQuery);
  const now = useNow(60_000);
  return (
    <div className="mx-auto max-w-4xl p-8 text-sm print:max-w-none print:p-0">
      <header className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-semibold">Zeitplan · {tournament.name}</h1>
          <p className="text-muted-foreground">Stand {formatTime(now)}, geschätzt</p>
        </div>
        <Button className="print:hidden" onClick={() => window.print()}>
          <Printer />
          Drucken
        </Button>
      </header>
      <ScheduleView />
    </div>
  );
}
