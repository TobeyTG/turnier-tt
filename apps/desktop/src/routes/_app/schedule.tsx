import { createFileRoute } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { commands } from "@/bindings";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { ClassSummary } from "@/features/schedule/components/Schedule";
import { ScheduleGrid } from "@/features/schedule/components/ScheduleGrid";
import { finishedMatchesQuery, hallTablesQuery, planRowsQuery } from "@/queries";

export const Route = createFileRoute("/_app/schedule")({
  staticData: { title: "Zeitplan" },
  loader: ({ context: { queryClient } }) =>
    Promise.all([
      queryClient.query(finishedMatchesQuery),
      queryClient.query(planRowsQuery),
      queryClient.query(hallTablesQuery),
    ]),
  component: SchedulePage,
});

function SchedulePage() {
  return (
    <>
      <PageHeader
        title="Zeitplan"
        description="Spiele nach Uhrzeit und Tisch planen. Freie Tische füllen hält sich daran."
      >
        <Button
          variant="outline"
          onClick={() => commands.createWindow("/schedule-print", "print-schedule", "Zeitplan")}
        >
          <Printer />
          Drucken
        </Button>
      </PageHeader>
      <div className="mb-8 max-w-5xl">
        <ClassSummary />
      </div>
      <ScheduleGrid />
    </>
  );
}
