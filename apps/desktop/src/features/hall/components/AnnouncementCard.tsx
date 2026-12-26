import { useMutation } from "@tanstack/react-query";
import { Square, Volume2 } from "lucide-react";
import { OptionSelect } from "@/components/OptionSelect";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { useAnnouncementSettings } from "../hooks/useAnnouncementSettings";
import { useCanAnnounce } from "../hooks/useCanAnnounce";
import { useDownloadedVoice } from "../hooks/useDownloadedVoice";
import { useGermanVoices } from "../hooks/useGermanVoices";
import { DownloadedVoice } from "./DownloadedVoice";
import { announceSample, stopAnnouncements } from "../lib/announce";
import { downloadedVoice, tempoLabels } from "../lib/announcementSettings";

const automatic = "automatic";

export function AnnouncementCard() {
  const [settings, update] = useAnnouncementSettings();
  const voices = useGermanVoices();
  const downloaded = useDownloadedVoice();
  const canAnnounce = useCanAnnounce();
  const sample = useMutation({ mutationFn: announceSample });
  const voiceOptions: Record<string, string> = {
    [automatic]: "Automatisch",
    ...(downloaded.installed && { [downloadedVoice]: "Thorsten (heruntergeladen)" }),
    ...Object.fromEntries(voices.map((v) => [v.voiceURI, v.name])),
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Ansagen</CardTitle>
        <CardDescription>
          Wie dieser Rechner Aufrufe vorliest. Ein- und ausschalten lassen sie sich in der Turnierhalle.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel>Stimme</FieldLabel>
            <OptionSelect
              options={voiceOptions}
              value={settings.voice && settings.voice in voiceOptions ? settings.voice : automatic}
              onValueChange={(voice) => update({ voice: voice === automatic ? null : voice })}
              aria-label="Stimme"
            />
            {settings.voice === downloadedVoice && downloaded.supported && !downloaded.installed && (
              <FieldDescription>
                „Thorsten“ ist nicht mehr auf diesem Rechner, zum Beispiel nach einem Update. Lade die Stimme unten neu
                herunter.
              </FieldDescription>
            )}
            {voices.length === 0 && !downloaded.installed && (
              <FieldDescription>
                {downloaded.supported
                  ? "Keine deutsche Stimme gefunden. Lade unten eine herunter."
                  : "Keine deutsche Stimme gefunden. Installiere eine in den Spracheinstellungen des Betriebssystems."}
              </FieldDescription>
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
          onClick={() => (sample.isPending ? stopAnnouncements() : sample.mutate())}
        >
          {sample.isPending ? <Square /> : <Volume2 />}
          {sample.isPending ? "Stopp" : "Probe hören"}
        </Button>
        {downloaded.supported && <DownloadedVoice voice={downloaded} />}
      </CardContent>
    </Card>
  );
}
