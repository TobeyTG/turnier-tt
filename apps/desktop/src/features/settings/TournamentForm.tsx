import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { commands } from "@/bindings";
import { InputField, SelectField, SwitchField } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldGroup } from "@/components/ui/field";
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
  })
  .refine((values) => !values.sync_data || values.sync_token !== "", {
    path: ["sync_token"],
    message: "Ohne Zugangsschlüssel lehnt Turnier-TT Live die Übertragung ab",
  });
type Values = z.infer<typeof schema>;

export function TournamentForm({ tournament }: { tournament: Tournament }) {
  const { data: printers = [] } = useQuery(printersQuery);
  const {
    register,
    control,
    handleSubmit,
    getValues,
    reset,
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
    },
  });
  const testPrint = useMutation({ mutationFn: () => printTestPage(getValues("printer")) });
  const printerOptions = Object.fromEntries(printers.map((p) => [p.Name, p.Name]));

  const onSubmit = async (values: Values) => {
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
          <CardDescription>Schiedsrichterzettel, nur unter Windows.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup className="gap-4">
            <SelectField control={control} name="printer" label="Drucker" options={printerOptions} />
            <SwitchField control={control} name="print_on_shout" label="Zettel beim Aufruf an den Tisch drucken" />
          </FieldGroup>
        </CardContent>
        <CardFooter>
          <Button type="button" variant="outline" onClick={() => testPrint.mutate()} disabled={testPrint.isPending}>
            Testseite drucken
          </Button>
        </CardFooter>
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
              label="Zugangsschlüssel"
              type="password"
              autoComplete="off"
              description="Steht in der Server-Konfiguration als LIVE_SYNC_TOKEN."
              error={errors.sync_token}
              {...register("sync_token")}
            />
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
