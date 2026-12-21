import { createFileRoute } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { commands } from "@/bindings";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { ScheduleView } from "@/features/schedule/Schedule";

export const Route = createFileRoute("/_app/schedule")({
  staticData: { title: "Zeitplan" },
  component: SchedulePage,
});

function SchedulePage() {
  return (
    <>
      <PageHeader
        title="Zeitplan"
        description="Geschätzt aus Tischen, Spieldauer und Beginn der Klassen. Passt sich nach jedem Ergebnis an."
      >
        <Button
          variant="outline"
          onClick={() => commands.createWindow("/schedule-print", "print-schedule", "Zeitplan")}
        >
          <Printer />
          Drucken
        </Button>
      </PageHeader>
      <div className="max-w-5xl">
        <ScheduleView />
      </div>
    </>
  );
}
