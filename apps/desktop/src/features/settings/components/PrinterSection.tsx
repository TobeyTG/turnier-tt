import { useId } from "react";
import { useMutation, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { OptionSelect } from "@/components/OptionSelect";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { printTestPage } from "@/features/print/lib/matchSheet";
import { networkQuery, printersQuery, tournamentQuery } from "@/queries";
import { useSaveTournament } from "../hooks/useSaveTournament";
import { SettingsSection } from "./SettingsSection";

export function PrinterSection() {
  return (
    <SettingsSection
      title="Drucker"
      description="Druckt Schiedsrichterzettel ohne Druckdialog. Im Netzbetrieb druckt immer der Hauptrechner."
    >
      <PrinterSettings />
    </SettingsSection>
  );
}

function PrinterSettings() {
  const { data, isFetching, refetch } = useQuery(printersQuery);
  const {
    data: { printer, print_on_shout },
  } = useSuspenseQuery(tournamentQuery);
  const { data: atHost } = useSuspenseQuery({ ...networkQuery, select: (network) => !!network.host });
  const save = useSaveTournament();
  const testPrint = useMutation({
    mutationFn: () => printTestPage(printer),
    onSuccess: () => toast.success("Testseite gesendet"),
  });
  const onShoutId = useId();
  if (data && !data.supported)
    return (
      <p className="text-muted-foreground">
        {atHost ? "Am Hauptrechner" : "Auf diesem Rechner"} ist kein Drucksystem (CUPS) installiert.
        Schiedsrichterzettel öffnen sich deshalb im Druckdialog.
      </p>
    );

  const printers = data?.printers ?? [];
  const chosen = printers.find((p) => p.name === printer);
  const options = Object.fromEntries(
    printers.map((p) => [p.name, `${p.name}${p.default ? " (Standard)" : ""}${p.offline ? " – offline" : ""}`]),
  );
  if (printer && !chosen) options[printer] = `${printer} – nicht gefunden`;
  const problem =
    printer && !chosen
      ? `„${printer}“ ist ${atHost ? "am Hauptrechner" : "auf diesem Rechner"} nicht installiert.`
      : chosen?.offline
        ? `„${printer}“ ist offline. Einschalten oder Kabel prüfen, dann neu suchen.`
        : undefined;

  return (
    <>
      <Field>
        <FieldLabel>Drucker</FieldLabel>
        <div className="flex flex-wrap gap-2">
          <OptionSelect
            options={options}
            value={printer || undefined}
            onValueChange={(next) => save.mutate({ printer: next })}
            placeholder={printers.length ? "Drucker wählen" : "Kein Drucker gefunden"}
            className="min-w-72"
            aria-label="Drucker"
          />
          <Button
            variant="outline"
            size="icon"
            aria-label="Drucker neu suchen"
            onClick={() => void refetch()}
            disabled={isFetching}
          >
            <RefreshCw className={isFetching ? "animate-spin" : undefined} />
          </Button>
          <Button variant="outline" onClick={() => testPrint.mutate()} disabled={testPrint.isPending || !chosen}>
            Testseite drucken
          </Button>
        </div>
        {!printer && <FieldDescription>Noch kein Drucker gewählt.</FieldDescription>}
        {problem && <FieldDescription className="text-destructive">{problem}</FieldDescription>}
      </Field>
      <Field orientation="horizontal">
        <Switch
          id={onShoutId}
          checked={print_on_shout}
          disabled={!printer}
          onCheckedChange={(on) => save.mutate({ print_on_shout: on })}
        />
        <FieldLabel htmlFor={onShoutId}>Zettel beim Aufruf an den Tisch drucken</FieldLabel>
      </Field>
    </>
  );
}
