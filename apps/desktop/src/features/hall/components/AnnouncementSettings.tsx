import { useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { Square, Volume2 } from "lucide-react";
import { OptionSelect } from "@/components/OptionSelect";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { SettingsSection } from "@/features/settings/components/SettingsSection";
import { useAnnouncementSettings } from "../hooks/useAnnouncementSettings";
import { useCanAnnounce } from "../hooks/useCanAnnounce";
import { useDownloadedVoice } from "../hooks/useDownloadedVoice";
import { useGermanVoices } from "../hooks/useGermanVoices";
import { DownloadedVoice } from "./DownloadedVoice";
import { announceSample, stopSample } from "../lib/announce";
import { downloadedVoice, tempoLabels } from "../lib/announcementSettings";

const automatic = "automatic";

export function AnnouncementSettings() {
  const [settings, update] = useAnnouncementSettings();
  const voices = useGermanVoices();
  const downloaded = useDownloadedVoice();
  const canAnnounce = useCanAnnounce();
  const sample = useMutation({ mutationFn: announceSample });
  useEffect(() => stopSample, []);
  const voiceOptions: Record<string, string> = {
    [automatic]: canAnnounce ? "Automatisch" : "Keine Stimme vorhanden",
    ...(downloaded.installed && { [downloadedVoice]: "Supertonic (heruntergeladen)" }),
    ...Object.fromEntries(voices.map((v) => [v.voiceURI, v.name])),
  };

  return (
    <>
      <SettingsSection
        title="Aufrufe vorlesen"
        description="Gilt nur für diesen Rechner. Ein- und ausschalten lassen sich Ansagen in der Turnierhalle."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel>Stimme</FieldLabel>
            <OptionSelect
              options={voiceOptions}
              value={settings.voice && settings.voice in voiceOptions ? settings.voice : automatic}
              onValueChange={(voice) => update({ voice: voice === automatic ? null : voice })}
              disabled={!canAnnounce}
              aria-label="Stimme"
            />
            {!downloaded.installed && settings.voice === downloadedVoice ? (
              <FieldDescription>
                Die heruntergeladene Stimme ist nicht mehr auf diesem Rechner, zum Beispiel nach einem Update. Lade sie
                unten neu herunter.
              </FieldDescription>
            ) : !canAnnounce ? (
              <FieldDescription>
                Auf diesem Rechner kann noch nichts sprechen. Lade unten eine Stimme herunter.
              </FieldDescription>
            ) : (
              voices.length === 0 &&
              !downloaded.installed && (
                <FieldDescription>Keine deutsche Stimme gefunden. Lade unten eine herunter.</FieldDescription>
              )
            )}
          </Field>
          <Field>
            <FieldLabel>Tempo</FieldLabel>
            <OptionSelect
              options={tempoLabels}
              value={settings.tempo}
              onValueChange={(tempo) => update({ tempo })}
              aria-label="Tempo"
            />
          </Field>
        </div>
        <Field orientation="horizontal">
          <Switch id="announcement-gong" checked={settings.gong} onCheckedChange={(gong) => update({ gong })} />
          <FieldLabel htmlFor="announcement-gong" className="font-normal">
            Gong vor der Ansage
          </FieldLabel>
        </Field>
        <Field orientation="horizontal">
          <Switch id="announcement-twice" checked={settings.twice} onCheckedChange={(twice) => update({ twice })} />
          <FieldLabel htmlFor="announcement-twice" className="font-normal">
            Zweimal ausrufen
          </FieldLabel>
        </Field>
        <Button
          variant="outline"
          className="self-start"
          disabled={!canAnnounce}
          onClick={() => (sample.isPending ? stopSample() : sample.mutate())}
        >
          {sample.isPending ? <Square /> : <Volume2 />}
          {sample.isPending ? "Stopp" : "Probe hören"}
        </Button>
      </SettingsSection>
      <SettingsSection title="Bessere Stimme" description="Zum Herunterladen, vor allem für laute Hallen.">
        <DownloadedVoice voice={downloaded} />
      </SettingsSection>
    </>
  );
}
