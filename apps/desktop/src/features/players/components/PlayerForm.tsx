import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { CreatableComboboxField, InputField, SelectField } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { divisionsQuery, playersQuery } from "@/queries";
import { playerSchema, type PlayerFormValues } from "../lib/schema";

const genders = { men: "männlich", woman: "weiblich" } as const;

interface PlayerFormProps {
  defaultValues: PlayerFormValues;
  submitLabel: string;
  onSubmit: (values: PlayerFormValues) => Promise<unknown>;
  /** From click-TT: name and birth year stay, the click-TT export finds the player by them. */
  fromClickTt?: boolean;
}

export function PlayerForm({ defaultValues, submitLabel, onSubmit, fromClickTt = false }: PlayerFormProps) {
  const { data: divisions } = useSuspenseQuery(divisionsQuery);
  const { data: clubs } = useSuspenseQuery({
    ...playersQuery,
    select: (players) =>
      [...new Set(players.flatMap((player) => (player.club ? [player.club] : [])))].toSorted((a, b) =>
        a.localeCompare(b, "de"),
      ),
  });
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<PlayerFormValues>({ resolver: zodResolver(playerSchema), defaultValues, mode: "onTouched" });
  const number = { valueAsNumber: true } as const;
  const [pronouncing, setPronouncing] = useState(!!defaultValues.pronunciation);

  return (
    <form noValidate className="flex flex-col gap-6" onSubmit={handleSubmit(onSubmit)}>
      <FieldGroup className="grid grid-cols-2 gap-4">
        <InputField label="Vorname" readOnly={fromClickTt} error={errors.first_name} {...register("first_name")} />
        <InputField label="Nachname" readOnly={fromClickTt} error={errors.last_name} {...register("last_name")} />
        <Collapsible className="col-span-2" open={pronouncing || !!errors.pronunciation} onOpenChange={setPronouncing}>
          <CollapsibleTrigger
            render={<Button type="button" variant="ghost" size="sm" className="group -ml-2 text-muted-foreground" />}
          >
            <ChevronRight className="transition-transform group-data-panel-open:rotate-90" />
            Aussprache anpassen
          </CollapsibleTrigger>
          <CollapsibleContent className="-mx-1 h-(--collapsible-panel-height) overflow-hidden px-1 pt-2 pb-1 transition-[height] duration-200 data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none">
            <InputField
              label="Aussprache (optional)"
              placeholder="z. B. Dang Tschiu"
              description="Der ganze Name, wie ihn die Ansage sprechen soll, falls sie ihn falsch liest."
              error={errors.pronunciation}
              {...register("pronunciation")}
            />
          </CollapsibleContent>
        </Collapsible>
        <div className="col-span-2">
          <CreatableComboboxField
            control={control}
            name="club"
            label="Verein"
            options={clubs}
            placeholder="Verein wählen oder eingeben"
            createLabel={(club) => `„${club}“ neu anlegen`}
          />
        </div>

        <SelectField control={control} name="gender" label="Geschlecht" options={genders} />
        <InputField
          label="Jahrgang"
          type="number"
          readOnly={fromClickTt}
          description={fromClickTt ? "Name und Jahrgang kommen aus click-TT und bleiben für den Export so." : undefined}
          error={errors.birth_year}
          {...register("birth_year", number)}
        />
        <InputField label="TTR" type="number" error={errors.ttr} {...register("ttr", number)} />
      </FieldGroup>
      <FieldSet>
        <FieldLegend variant="label">Spielklassen</FieldLegend>
        {divisions.length === 0 && <p className="text-sm text-muted-foreground">Noch keine Spielklassen angelegt.</p>}
        <Controller
          control={control}
          name="division_ids"
          render={({ field }) => (
            <FieldGroup className="gap-2">
              {divisions.map((division) => (
                <Field key={division.id} orientation="horizontal">
                  <Checkbox
                    id={`division-${division.id}`}
                    checked={field.value.includes(division.id)}
                    onCheckedChange={(checked) =>
                      field.onChange(
                        checked ? [...field.value, division.id] : field.value.filter((id) => id !== division.id),
                      )
                    }
                  />
                  <FieldLabel htmlFor={`division-${division.id}`} className="font-normal">
                    {division.name}
                  </FieldLabel>
                </Field>
              ))}
            </FieldGroup>
          )}
        />
      </FieldSet>
      <Button type="submit" disabled={isSubmitting}>
        {submitLabel}
      </Button>
    </form>
  );
}
