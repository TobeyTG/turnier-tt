import { Badge } from "@/components/ui/badge";
import { cn } from "@/utils/cn";

const tones = {
  neutral: "border-border bg-background text-foreground",
  primary: "border-transparent bg-primary text-primary-foreground",
  muted: "border-transparent bg-muted text-muted-foreground",
  warning: "border-transparent bg-warning/15 text-warning",
} as const;

export type Tone = keyof typeof tones;

/** One status vocabulary for matches, tables and Spielklassen (see docs/ui-concept.md). */
export function StatusBadge({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <Badge variant="outline" className={cn(tones[tone])}>
      {children}
    </Badge>
  );
}
