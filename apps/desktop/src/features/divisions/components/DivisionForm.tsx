import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { DatePickerField, InputField, SelectField, SwitchField } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { FieldGroup, FieldLegend, FieldSet } from "@/components/ui/field";
import { divisionTypes, genders, systems, teamSystems, winSetsOptions } from "../lib/labels";
import { divisionSchema, type DivisionFormValues } from "../lib/schema";

interface DivisionFormProps {
  defaultValues: DivisionFormValues;
  submitLabel: string;
  /** An Endrunde or Trostrunde: paid with its Vorrunde, so no fees of its own. */
  followUp?: boolean;
  onSubmit: (values: DivisionFormValues) => Promise<unknown>;
}

export function DivisionForm({ defaultValues, submitLabel, followUp, onSubmit }: DivisionFormProps) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<DivisionFormValues>({ resolver: zodResolver(divisionSchema), defaultValues, mode: "onTouched" });
  const number = { valueAsNumber: true } as const;
  const system = useWatch({ control, name: "system" });
  const type = useWatch({ control, name: "division_type" });

  return (
    <form noValidate className="flex max-w-3xl flex-col gap-8" onSubmit={handleSubmit(onSubmit)}>
      <FieldSet>
        <FieldLegend>Allgemein</FieldLegend>
        <FieldGroup className="grid gap-4 sm:grid-cols-2">
          <InputField label="Name" placeholder="z. B. Herren A" error={errors.name} {...register("name")} />
          <SelectField control={control} name="division_type" label="Art" options={divisionTypes} />
          <SelectField control={control} name="gender" label="Geschlecht" options={genders} />
          <div className="grid grid-cols-2 gap-4">
            <DatePickerField control={control} name="date" label="Datum" />
            <InputField label="Beginn" type="time" error={errors.time} {...register("time")} />
          </div>
        </FieldGroup>
      </FieldSet>
      <FieldSet>
        <FieldLegend>Teilnahme</FieldLegend>
        <FieldGroup className="grid gap-4 sm:grid-cols-4">
          <InputField
            label="Jahrgang von"
            type="number"
            error={errors.birth_year_from}
            {...register("birth_year_from", number)}
          />
          <InputField
            label="Jahrgang bis"
            type="number"
            error={errors.birth_year_till}
            {...register("birth_year_till", number)}
          />
          <InputField label="TTR von" type="number" error={errors.ttr_from} {...register("ttr_from", number)} />
          <InputField label="TTR bis" type="number" error={errors.ttr_until} {...register("ttr_until", number)} />
          {!followUp && (
            <>
              <InputField
                label="Startgeld (€)"
                type="number"
                step="0.5"
                error={errors.start_money}
                {...register("start_money", number)}
              />
              <InputField
                label="Nachmeldegebühr (€)"
                type="number"
                step="0.5"
                error={errors.late_registration_fee}
                {...register("late_registration_fee", number)}
              />
            </>
          )}
        </FieldGroup>
      </FieldSet>
      <FieldSet>
        <FieldLegend>Spielmodus</FieldLegend>
        <FieldGroup className="grid gap-4 sm:grid-cols-3">
          <SelectField control={control} name="system" label="Spielsystem" options={systems} />
          {type === "team" && (
            <SelectField control={control} name="team_system" label="Mannschaftssystem" options={teamSystems} />
          )}
          <SelectField control={control} name="win_sets" label="Gewinnsätze" options={winSetsOptions} />
          <InputField
            label="Punkte pro Satz"
            type="number"
            error={errors.winning_points}
            {...register("winning_points", number)}
          />
          <InputField
            label="Minuten pro Spiel"
            type="number"
            placeholder="nach Gewinnsätzen"
            description="Für den Zeitplan. Leer: 15, 20 oder 30 Minuten bei 2, 3 oder 4 Gewinnsätzen."
            error={errors.match_minutes}
            {...register("match_minutes", {
              setValueAs: (value) => (value === "" || value === null ? null : Number(value)),
            })}
          />
        </FieldGroup>
        {type === "team" && (
          <FieldGroup className="gap-3">
            <SwitchField
              control={control}
              name="play_all"
              label="Alle Spiele austragen"
              description="Sonst endet ein Mannschaftskampf, sobald eine Mannschaft den Siegpunkt hat."
            />
          </FieldGroup>
        )}
        {(system === "groups_ko" || system === "ko") && (
          <FieldGroup className="gap-3">
            <SwitchField control={control} name="play_out_third_place" label="Platz 3 ausspielen" />
            <SwitchField control={control} name="play_out_all_ko_places" label="Im KO alle Plätze ausspielen" />
          </FieldGroup>
        )}
        {system === "double_ko" && (
          <FieldGroup className="gap-3">
            <SwitchField
              control={control}
              name="final_rematch"
              label="Rückspiel im Finale, wenn der Sieger der Verliererrunde gewinnt"
            />
          </FieldGroup>
        )}
      </FieldSet>
      <div>
        <Button type="submit" disabled={isSubmitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
