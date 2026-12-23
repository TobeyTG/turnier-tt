import { useId, useState, type ReactNode } from "react";
import { CalendarIcon, Plus } from "lucide-react";
import { de } from "react-day-picker/locale";
import { type Control, Controller, type FieldPath, type FieldValues } from "react-hook-form";
import { OptionSelect } from "@/components/OptionSelect";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";

interface InputFieldProps extends React.ComponentProps<"input"> {
  label: ReactNode;
  error?: { message?: string };
  description?: ReactNode;
}

export function InputField({ label, error, description, ...inputProps }: InputFieldProps) {
  const id = useId();
  return (
    <Field data-invalid={!!error || undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input id={id} aria-invalid={!!error || undefined} {...inputProps} />
      {description && <FieldDescription>{description}</FieldDescription>}
      <FieldError errors={[error]} />
    </Field>
  );
}

interface ControlledProps<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  label: ReactNode;
}

export function SelectField<T extends FieldValues>({
  control,
  name,
  label,
  options,
}: ControlledProps<T> & { options: Record<string, string> }) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid || undefined}>
          <FieldLabel>{label}</FieldLabel>
          <OptionSelect
            options={options}
            value={field.value}
            onValueChange={field.onChange}
            aria-label={String(label)}
          />
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  );
}

export function SwitchField<T extends FieldValues>({
  control,
  name,
  label,
  description,
}: ControlledProps<T> & { description?: ReactNode }) {
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Field orientation="horizontal">
          <Switch id={id} checked={field.value} onCheckedChange={field.onChange} />
          <div className="flex flex-col gap-1">
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            {description && <FieldDescription>{description}</FieldDescription>}
          </div>
        </Field>
      )}
    />
  );
}

const toIsoDay = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const fromIsoDay = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  return year ? new Date(year, month - 1, day) : undefined;
};

export function DatePickerField<T extends FieldValues>({ control, name, label }: ControlledProps<T>) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const date = fromIsoDay(field.value ?? "");
        return (
          <Field data-invalid={fieldState.invalid || undefined}>
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            <Popover open={open} onOpenChange={setOpen}>
              <PopoverTrigger
                render={
                  <Button
                    id={id}
                    variant="outline"
                    aria-invalid={fieldState.invalid || undefined}
                    className="justify-start font-normal data-[empty]:text-muted-foreground"
                    data-empty={date ? undefined : ""}
                  />
                }
              >
                <CalendarIcon />
                {date
                  ? date.toLocaleDateString("de-DE", {
                      weekday: "short",
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                    })
                  : "Datum wählen"}
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  locale={de}
                  selected={date}
                  defaultMonth={date}
                  onSelect={(day) => {
                    field.onChange(day ? toIsoDay(day) : "");
                    field.onBlur();
                    setOpen(false);
                  }}
                />
              </PopoverContent>
            </Popover>
            <FieldError errors={[fieldState.error]} />
          </Field>
        );
      }}
    />
  );
}

interface CreatableComboboxProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  options: string[];
  placeholder?: string;
  createLabel: (text: string) => string;
  invalid?: boolean;
}

function CreatableCombobox({
  id,
  value,
  onChange,
  onBlur,
  options,
  placeholder,
  createLabel,
  invalid,
}: CreatableComboboxProps) {
  const [query, setQuery] = useState(value);
  const typed = query.trim();
  const isNew = typed !== "" && !options.some((option) => option.toLowerCase() === typed.toLowerCase());
  const items = isNew ? [...options, typed] : options;
  return (
    <Combobox
      items={items}
      // Without a language set (LANG=C), the system's comparison is case-sensitive.
      locale="de"
      value={value || null}
      onValueChange={(next) => onChange(next ?? "")}
      inputValue={query}
      onInputValueChange={setQuery}
      autoHighlight
    >
      <ComboboxInput
        id={id}
        placeholder={placeholder}
        aria-invalid={invalid || undefined}
        showClear={!!value}
        onBlur={() => {
          if (typed !== value) onChange(typed);
          onBlur();
        }}
      />
      <ComboboxContent>
        <ComboboxEmpty>Nichts gefunden</ComboboxEmpty>
        <ComboboxList>
          {(item: string) => (
            <ComboboxItem key={item} value={item}>
              {isNew && item === typed ? (
                <>
                  <Plus className="text-muted-foreground" />
                  {createLabel(item)}
                </>
              ) : (
                item
              )}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

export function CreatableComboboxField<T extends FieldValues>({
  control,
  name,
  label,
  ...props
}: ControlledProps<T> & Pick<CreatableComboboxProps, "options" | "placeholder" | "createLabel">) {
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid || undefined}>
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
          <CreatableCombobox
            id={id}
            value={field.value ?? ""}
            onChange={field.onChange}
            onBlur={field.onBlur}
            invalid={fieldState.invalid}
            {...props}
          />
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  );
}
