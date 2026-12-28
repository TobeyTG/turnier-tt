import type { ComponentProps } from "react";
import { Search } from "lucide-react";
import { InputGroup, InputGroupAddon, InputGroupClear, InputGroupInput } from "@/components/ui/input-group";

interface SearchInputProps extends Omit<ComponentProps<typeof InputGroupInput>, "value" | "onChange"> {
  value: string;
  onChange: (value: string) => void;
}

/** `className` goes to the whole field, the rest to the input. */
export function SearchInput({ value, onChange, className, ...props }: SearchInputProps) {
  return (
    <InputGroup className={className}>
      <InputGroupAddon>
        <Search />
      </InputGroupAddon>
      <InputGroupInput value={value} onChange={(event) => onChange(event.target.value)} {...props} />
      {value && <InputGroupClear onClear={() => onChange("")} />}
    </InputGroup>
  );
}
