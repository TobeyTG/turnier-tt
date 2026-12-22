import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { type Control, useController, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { commands } from "@/bindings";
import { InputField, SwitchField } from "@/components/form/fields";
import { OptionSelect } from "@/components/OptionSelect";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { printTestPage } from "@/features/hall/print";
import { printersQuery } from "@/queries";
import type { Tournament } from "@/types/db";
import { intIn, text } from "@/utils/validation";

const schema = z
  .object({
    name: text(80),
    place: text(80),
    table_number: intIn(1, 200, "die Anzahl Tische"),
    print_on_shout: z.boolean(),
    printer: z.string(),
    sync_data: z.boolean(),
    sync_token: z.string().trim().max(200, "Höchstens 200 Zeichen"),
    live_url: z
      .string()
      .trim()
      .refine((url) => url === "" || /^https?:\/\/[^\s/]+/.test(url), "Eine Adresse wie https://live.meinverein.de"),
    self_scoring: z.boolean(),
  })
  .refine((values) => !values.self_scoring || values.sync_data, {
    path: ["self_scoring"],
    message: "Die Ergebnismeldung läuft über Turnier-TT Live: schalte die Übertragung mit ein",
  })
  .refine((values) => !values.sync_data || values.sync_token !== "", {
    path: ["sync_token"],
    message: "Ohne Zugangsschlüssel lehnt Turnier-TT Live die Übertragung ab",
  });
type Values = z.infer<typeof schema>;

export function TournamentForm({ tournament }: { tournament: Tournament }) {
  const {
    register,
    control,
    handleSubmit,
    getValues,
    reset,
    setError,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: "onTouched",
    defaultValues: {
      name: tournament.name,
      place: tournament.place,
      table_number: tournament.table_number,
      print_on_shout: tournament.print_on_shout,
      printer: tournament.printer,
      sync_data: tournament.sync_data,
      sync_token: tournament.sync_token,
      live_url: tournament.live_url,
      self_scoring: tournament.self_scoring,
    },
  });
  const { data: defaultLiveUrl } = useQuery({
    queryKey: ["default-live-url"],
    queryFn: () => commands.defaultLiveUrl(),
  });
  const testPrint = useMutation({
    mutationFn: () => printTestPage(getValues("printer")),
    onSuccess: () => toast.success("Testseite gesendet"),
  });

  const onSubmit = async (values: Values) => {
    if (values.sync_data && !values.live_url && !defaultLiveUrl) {
      setError("live_url", { message: "Diese Version kennt keinen Server: trage die Adresse deines Servers ein" });
      return;
    }
    await commands.createOrUpdateTournament({ ...values, uuid: tournament.uuid });
    reset(values);
    toast.success("Einstellungen gespeichert");
  };

  return (
    <form noValidate className="flex flex-col gap-6" onSubmit={handleSubmit(onSubmit)}>
      <Card>
        <CardHeader>
          <CardTitle>Turnier</CardTitle>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid gap-4 sm:grid-cols-3">
            <InputField label="Name" error={errors.name} {...register("name")} />
            <InputField label="Ort" error={errors.place} {...register("place")} />
            <InputField
              label="Tische"
              type="number"
              error={errors.table_number}
              {...register("table_number", { valueAsNumber: true })}
            />
          </FieldGroup>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Drucken</CardTitle>
          <CardDescription>Schiedsrichterzettel ohne Druckdialog.</CardDescription>
        </CardHeader>
        <PrinterSettings control={control} testPrint={() => testPrint.mutate()} testing={testPrint.isPending} />
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Turnier-TT Live</CardTitle>
          <CardDescription>Ergebnisse online veröffentlichen.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup className="gap-4">
            <SwitchField control={control} name="sync_data" label="Ergebnisse live übertragen" />
            <InputField
              label="Adresse"
              type="url"
              autoComplete="off"
              placeholder={defaultLiveUrl ?? "https://live.meinverein.de"}
              description={
                defaultLiveUrl
                  ? "Leer lassen für den eingebauten Server. Mit eigenem Server trägst du dessen Adresse ein."
                  : "Die Adresse deines Turnier-TT-Live-Servers."
              }
              error={errors.live_url}
              {...register("live_url")}
            />
            <InputField
              label="Zugangsschlüssel"
              type="password"
              autoComplete="off"
              description="Steht in der Server-Konfiguration als LIVE_SYNC_TOKEN."
              error={errors.sync_token}
              {...register("sync_token")}
            />
            <SwitchField control={control} name="self_scoring" label="Spieler melden Ergebnisse selbst" />
            <FieldDescription className="-mt-2">
              Jeder Spieler bekommt eine PIN (Spieler → PIN-Zettel). Nach dem Spiel trägt er die Sätze auf Turnier-TT
              Live ein, der Gegner bestätigt mit seiner PIN, und das Ergebnis landet von selbst hier. Braucht die
              Live-Übertragung.
            </FieldDescription>
            <FieldError errors={[errors.self_scoring]} />
          </FieldGroup>
        </CardContent>
      </Card>
      <div>
        <Button type="submit" disabled={!isDirty || isSubmitting}>
          Speichern
        </Button>
      </div>
    </form>
  );
}

function PrinterSettings({
  control,
  testPrint,
  testing,
}: {
  control: Control<Values>;
  testPrint: () => void;
  testing: boolean;
}) {
  const { data, isFetching, refetch } = useQuery(printersQuery);
  const { field } = useController({ control, name: "printer" });
  if (data && !data.supported)
    return (
      <CardContent>
        <p className="text-sm text-muted-foreground">
          Auf diesem Rechner ist kein Drucksystem (CUPS) installiert. Schiedsrichterzettel öffnen sich deshalb im
          Druckdialog.
        </p>
      </CardContent>
    );

  const printers = data?.printers ?? [];
  const chosen = printers.find((p) => p.name === field.value);
  const options = Object.fromEntries(
    printers.map((p) => [p.name, `${p.name}${p.default ? " (Standard)" : ""}${p.offline ? " – offline" : ""}`]),
  );
  if (field.value && !chosen) options[field.value] = `${field.value} – nicht gefunden`;
  const problem = !field.value
    ? "Noch kein Drucker gewählt."
    : !chosen
      ? `„${field.value}“ ist auf diesem Rechner nicht installiert.`
      : chosen.offline
        ? `„${field.value}“ ist offline. Einschalten oder Kabel prüfen, dann neu suchen.`
        : undefined;

  return (
    <>
      <CardContent>
        <FieldGroup className="gap-4">
          <Field>
            <FieldLabel>Drucker</FieldLabel>
            <div className="flex gap-2">
              <OptionSelect
                options={options}
                value={field.value || undefined}
                onValueChange={field.onChange}
                placeholder={printers.length ? "Drucker wählen" : "Kein Drucker gefunden"}
                className="min-w-72"
                aria-label="Drucker"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Drucker neu suchen"
                onClick={() => void refetch()}
                disabled={isFetching}
              >
                <RefreshCw className={isFetching ? "animate-spin" : undefined} />
              </Button>
            </div>
            {problem && <FieldDescription className="text-destructive">{problem}</FieldDescription>}
          </Field>
          <SwitchField control={control} name="print_on_shout" label="Zettel beim Aufruf an den Tisch drucken" />
        </FieldGroup>
      </CardContent>
      <CardFooter>
        <Button type="button" variant="outline" onClick={testPrint} disabled={testing || !chosen}>
          Testseite drucken
        </Button>
      </CardFooter>
    </>
  );
}
