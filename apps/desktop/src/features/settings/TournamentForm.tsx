import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { type Control, FormProvider, useController, useForm } from "react-hook-form";
import { toast } from "sonner";
import { commands } from "@/bindings";
import { InputField, SwitchField } from "@/components/form/fields";
import { OptionSelect } from "@/components/OptionSelect";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { printTestPage } from "@/features/hall/print";
import { LiveCard } from "@/features/settings/LiveCard";
import { DEFAULT_LIVE_HOST, tournamentSchema, type TournamentValues } from "@/features/settings/tournamentSchema";
import { printersQuery } from "@/queries";
import type { Tournament } from "@/types/db";

export function TournamentForm({ tournament }: { tournament: Tournament }) {
  const form = useForm<TournamentValues>({
    resolver: zodResolver(tournamentSchema),
    mode: "onTouched",
    defaultValues: {
      name: tournament.name,
      place: tournament.place,
      table_number: tournament.table_number,
      print_on_shout: tournament.print_on_shout,
      printer: tournament.printer,
      sync_data: tournament.sync_data,
      sync_token: tournament.sync_token,
      // Typed in by hand, it is still the default one.
      live_url: tournament.live_url.includes(`//${DEFAULT_LIVE_HOST}`) ? "" : tournament.live_url,
      self_scoring: tournament.self_scoring,
    },
  });
  const {
    register,
    control,
    handleSubmit,
    getValues,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = form;
  const testPrint = useMutation({
    mutationFn: () => printTestPage(getValues("printer")),
    onSuccess: () => toast.success("Testseite gesendet"),
  });

  const onSubmit = async (values: TournamentValues) => {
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
      <FormProvider {...form}>
        <LiveCard />
      </FormProvider>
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
  control: Control<TournamentValues>;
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
