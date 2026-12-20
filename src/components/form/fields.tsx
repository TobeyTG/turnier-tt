import { useId, type ReactNode } from "react";
import { type Control, Controller, type FieldPath, type FieldValues } from "react-hook-form";
import { OptionSelect } from "@/components/OptionSelect";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

interface InputFieldProps extends React.ComponentProps<"input"> {
  label: ReactNode;
  error?: { message?: string };
  description?: ReactNode;
}

/** Label, input and error in one; spread `register(...)` into it. */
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

export function SwitchField<T extends FieldValues>({ control, name, label }: ControlledProps<T>) {
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Field orientation="horizontal">
          <Switch id={id} checked={field.value} onCheckedChange={field.onChange} />
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
        </Field>
      )}
    />
  );
}
