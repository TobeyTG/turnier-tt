import { useId } from "react";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { KeyRound, QrCode } from "lucide-react";
import { commands } from "@/bindings";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { liveUrlQuery, tournamentQuery } from "@/queries";
import { useSaveTournament } from "../hooks/useSaveTournament";
import { SettingsSection } from "./SettingsSection";

/** What the hall needs once the tournament is live. */
export function LiveHallSections() {
  const { data: selfScoring } = useSuspenseQuery({ ...tournamentQuery, select: (t) => t.self_scoring });
  const { data: url } = useQuery(liveUrlQuery);
  const save = useSaveTournament();
  const id = useId();
  return (
    <>
      <SettingsSection title="Für Zuschauer" description="Die Seite deines Turniers, als Link oder zum Scannen.">
        {url && <p className="font-mono break-all select-text">{url}</p>}
        <div>
          <Button variant="outline" onClick={() => commands.createWindow("/live-poster", "print-live", "Aushang Live")}>
            <QrCode />
            Aushang mit QR-Code
          </Button>
        </div>
      </SettingsSection>
      <SettingsSection
        title="Ergebnisse vom Handy"
        description="Spieler tragen ihr Ergebnis mit ihrer PIN ein, der Gegner bestätigt."
      >
        <Field orientation="horizontal">
          <Switch id={id} checked={selfScoring} onCheckedChange={(self_scoring) => save.mutate({ self_scoring })} />
          <FieldLabel htmlFor={id}>Spieler melden Ergebnisse selbst</FieldLabel>
        </Field>
        {selfScoring && (
          <div>
            <Button variant="outline" onClick={() => commands.createWindow("/pins-print", "print-pins", "PIN-Zettel")}>
              <KeyRound />
              PIN-Zettel drucken
            </Button>
          </div>
        )}
      </SettingsSection>
    </>
  );
}
