import { Download, RotateCw, X } from "lucide-react";
import type { AvailableUpdate } from "@/bindings";
import { ExternalLink } from "@/components/ExternalLink";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress";
import { ReleaseNews } from "@/features/changelog/components/ReleaseNews";
import { parseNews } from "@/features/changelog/lib/changelog";
import { useUpdateSteps } from "../hooks/useUpdateSteps";

export function UpdateNotice({ update }: { update: AvailableUpdate }) {
  const { ready, downloading, installing, failed, progress, ...steps } = useUpdateSteps(update.version);
  const release = parseNews(update.news)[0] ?? { version: `v${update.version}`, date: "", sections: [] };
  const step = downloading
    ? { icon: <X />, label: "Abbrechen", run: steps.cancel }
    : ready
      ? { icon: <RotateCw />, label: "Installieren und neu starten", run: () => void steps.askToInstall() }
      : { icon: <Download />, label: "Herunterladen", run: steps.download };
  return (
    <ReleaseNews release={release} badge={<Badge>neu</Badge>}>
      <div className="mt-2 flex flex-col items-start gap-3 text-sm">
        {downloading && (
          <Progress className="w-full" value={progress}>
            <ProgressLabel>Wird heruntergeladen…</ProgressLabel>
            <ProgressValue />
          </Progress>
        )}
        <div role="status" className="text-muted-foreground">
          {installing ? (
            "Wird installiert, gleich startet Turnier-TT neu…"
          ) : failed ? (
            <>
              Klappt es nicht, lade Turnier-TT von der{" "}
              <ExternalLink href="https://turnier-tt.tobeytg.de/download/">Download-Seite</ExternalLink> und installiere
              es darüber. Deine Daten bleiben.
            </>
          ) : (
            ready &&
            "Das Update ist geladen. Installiere es, wenn gerade kein Turnier läuft. Schließt du Turnier-TT vorher, musst du es neu herunterladen."
          )}
        </div>
        {/* One button for all steps, so that it keeps the keyboard focus. */}
        <Button variant={downloading ? "outline" : "default"} disabled={installing} onClick={step.run}>
          {step.icon}
          {step.label}
        </Button>
      </div>
    </ReleaseNews>
  );
}
