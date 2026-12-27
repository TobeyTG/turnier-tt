import { Check } from "lucide-react";
import { InputField } from "@/components/form/fields";

export function AutosaveField({ saved, ...props }: React.ComponentProps<typeof InputField> & { saved: boolean }) {
  return (
    <div className="relative">
      <InputField {...props} />
      <span role="status" className="absolute top-0 right-0 flex items-center gap-1 text-xs text-muted-foreground">
        {saved && (
          <>
            <Check className="size-3.5 text-primary" />
            Gespeichert
          </>
        )}
      </span>
    </div>
  );
}
