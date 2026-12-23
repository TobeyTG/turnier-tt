import { z } from "zod";
import { useStored } from "@/hooks/useStored";

export const contentLabels = {
  groups: "Gruppen und Tabellen",
  ko: "KO-Baum",
  tables: "Tische",
  next: "Nächste Spiele",
  entries: "Meldeliste, bis ausgelost ist",
  live: "QR-Code für Live-Ergebnisse",
} as const;
export type Content = keyof typeof contentLabels;
export const contents = Object.keys(contentLabels) as Content[];

export const sizeLabels = { small: "Klein, viel auf einer Seite", normal: "Normal", large: "Groß" } as const;

const displaySchema = z.object({
  id: z.string(),
  name: z.string(),
  content: z.array(z.enum(contents)),
  /** null: every class, later ones included. */
  divisions: z.array(z.number()).nullable(),
  interval: z.number().min(5),
  size: z.enum(["small", "normal", "large"]),
  /** null: a normal window. */
  monitor: z.string().nullable(),
});
export type DisplayConfig = z.infer<typeof displaySchema>;

export const newDisplay = (name: string, monitor: string | null): DisplayConfig => ({
  id: crypto.randomUUID(),
  name,
  content: ["groups", "ko", "entries", "live"],
  divisions: null,
  interval: 20,
  size: "normal",
  monitor,
});

function parse(stored: string | null): DisplayConfig[] {
  try {
    return z.array(displaySchema).parse(JSON.parse(stored ?? "[]"));
  } catch {
    return [];
  }
}

/** The displays of this computer; an open one follows every change. */
export function useDisplays() {
  const [stored, store] = useStored("displays");
  const displays = parse(stored);
  const save = (next: DisplayConfig[]) => store(JSON.stringify(next));
  return {
    displays,
    add: (display: DisplayConfig) => save([...displays, display]),
    update: (id: string, change: Partial<DisplayConfig>) =>
      save(displays.map((d) => (d.id === id ? { ...d, ...change } : d))),
    remove: (id: string) => save(displays.filter((d) => d.id !== id)),
  };
}
