import type { ReactNode } from "react";
import { Download, Trash2, X } from "lucide-react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Button } from "@/components/ui/button";
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress";
import type { useDownloadedVoice } from "../hooks/useDownloadedVoice";

export function DownloadedVoice({ voice }: { voice: ReturnType<typeof useDownloadedVoice> }) {
  const { installed, progress, install, cancel, remove } = voice;
  return (
    <div className="flex flex-col items-start gap-3 border-t pt-4 text-sm">
      <p className="text-muted-foreground">
        Besser zu verstehen ist die computererzeugte Stimme „Supertonic“. Sie spricht ohne Internet, die Namen bleiben
        auf diesem Rechner. Sie braucht rund 400 MB und kommt nicht mit Turnier-TT, sondern über Hugging Face von{" "}
        <ExternalLink href="https://huggingface.co/supertone-oss-archive/supertonic-3">Supertone</ExternalLink>. Mit dem
        Herunterladen nimmst du deren{" "}
        <ExternalLink href="https://huggingface.co/supertone-oss-archive/supertonic-3/blob/main/LICENSE">
          Lizenz mit Nutzungsregeln
        </ExternalLink>{" "}
        (OpenRAIL-M) an. Sag in der Halle dazu, dass der Computer ausruft.
      </p>
      {progress !== null ? (
        <>
          <Progress className="w-full" value={progress}>
            <ProgressLabel>Wird heruntergeladen…</ProgressLabel>
            <ProgressValue />
          </Progress>
          <Button variant="outline" disabled={cancel.isPending} onClick={() => cancel.mutate()}>
            <X />
            Abbrechen
          </Button>
        </>
      ) : installed ? (
        <ConfirmButton
          variant="outline"
          title="Bessere Stimme entfernen?"
          description="Ansagen spricht dann wieder die Stimme des Betriebssystems, falls es eine hat. Für „Supertonic“ musst du die rund 400 MB neu herunterladen."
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
    <a
      href={href}
      className="underline underline-offset-2 hover:text-foreground"
      onClick={(event) => {
        event.preventDefault();
        void openUrl(href);
      }}
    >
      {children}
    </a>
  );
}
