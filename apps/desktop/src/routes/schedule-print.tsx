import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ClassSummary } from "@/features/schedule/components/Schedule";
import { ScheduleGrid } from "@/features/schedule/components/ScheduleGrid";
import { formatTime } from "@/features/schedule/lib/formatTime";
import { useNow } from "@/hooks/useNow";
import { tournamentQuery } from "@/queries";

export const Route = createFileRoute("/schedule-print")({
  component: PrintSchedule,
});

function PrintSchedule() {
  const { data: tournament } = useSuspenseQuery(tournamentQuery);
  const now = useNow(60_000);
  return (
    <div className="p-8 text-sm print:p-0">
      <style>{"@page { size: A4 landscape; }"}</style>
      <header className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-semibold">Zeitplan · {tournament.name}</h1>
          <p className="text-muted-foreground">Stand {formatTime(now)}</p>
        </div>
        <Button className="print:hidden" onClick={() => window.print()}>
          <Printer />
          Drucken
        </Button>
      </header>
      <ClassSummary />
      <div className="mt-8">
        <ScheduleGrid readOnly />
      </div>
    </div>
  );
}
