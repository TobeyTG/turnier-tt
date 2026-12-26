import type { ReactNode } from "react";
import { Download, Trash2 } from "lucide-react";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Button } from "@/components/ui/button";
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress";
import type { useDownloadedVoice } from "../hooks/useDownloadedVoice";

export function DownloadedVoice({ voice }: { voice: ReturnType<typeof useDownloadedVoice> }) {
  const { installed, progress, install, remove } = voice;
  return (
    <div className="flex flex-col items-start gap-3 border-t pt-4 text-sm">
      <p className="text-muted-foreground">
        Natürlicher klingt die Stimme „Thorsten“. Sie spricht ohne Internet, die Namen bleiben auf diesem Rechner.
        Download 150 bis 175 MB, danach bis zu 400 MB auf der Festplatte. Sie kommt nicht mit Turnier-TT, sondern von{" "}
        <ExternalLink href="https://github.com/OHF-Voice/piper1-gpl">Piper</ExternalLink> (eigenes Programm, Lizenz
        GPL-3.0, dort auch der Quellcode); die{" "}
        <ExternalLink href="https://huggingface.co/rhasspy/piper-voices/blob/6992629d6fdfcf57cbf19cae34e747a532a390f6/de/de_DE/thorsten/medium/MODEL_CARD">
          Aufnahmen
        </ExternalLink>{" "}
        sind gemeinfrei (CC0).
      </p>
      {progress ? (
        <Progress className="w-full" value={progress.step === "Downloading" ? progress.percent : null}>
          <ProgressLabel>
            {progress.step === "Downloading"
              ? "Wird heruntergeladen…"
              : "Weitere Teile werden geladen und eingerichtet, bitte online bleiben…"}
          </ProgressLabel>
          {progress.step === "Downloading" && <ProgressValue />}
        </Progress>
      ) : installed ? (
        <ConfirmButton
          variant="outline"
          title="Bessere Stimme entfernen?"
          description="Ansagen spricht dann wieder die Stimme des Betriebssystems, falls es eine hat. Für „Thorsten“ musst du die Dateien neu herunterladen."
          confirmLabel="Entfernen"
          disabled={remove.isPending}
          onConfirm={() => remove.mutate()}
        >
          <Trash2 />
          Bessere Stimme entfernen
        </ConfirmButton>
      ) : (
        <Button variant="outline" disabled={install.isPending} onClick={() => install.mutate()}>
          <Download />
          Bessere Stimme herunterladen
        </Button>
      )}
    </div>
  );
}

/** Opens in the browser; which addresses may is in src-tauri/capabilities/main.json. */
function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">
      {children}
    </a>
  );
}
