import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface OptionSelectProps<V extends string> {
  options: Record<V, string>;
  value: V | undefined;
  onValueChange: (value: V) => void;
  placeholder?: string;
  className?: string;
  "aria-label"?: string;
}

/** A select over a fixed `value → label` map; the shared shape of every dropdown in the app. */
export function OptionSelect<V extends string>({
  options,
  value,
  onValueChange,
  placeholder,
  className,
  "aria-label": ariaLabel,
}: OptionSelectProps<V>) {
  return (
    <Select items={options} value={value ?? null} onValueChange={(next) => next !== null && onValueChange(next as V)}>
      <SelectTrigger className={className} aria-label={ariaLabel}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {(Object.entries(options) as [V, string][]).map(([key, label]) => (
          <SelectItem key={key} value={key}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
