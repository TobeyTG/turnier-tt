import type { ComponentProps } from "react";
import MatchCard from "@/components/MatchCard";
import { cn } from "@/lib/utils";
import { bracketColumns, linkOf } from "@/utils/bracket";

type KoMatch = ComponentProps<typeof MatchCard>;

/** The rounds of a bracket with lines between them, drawn like in the desktop app. */
export default function Bracket({
  matches,
  label,
}: {
  matches: KoMatch[];
  label: (index: number, rounds: number) => string;
}) {
  const columns = bracketColumns(matches);
  return (
    // On a phone it scrolls up to the edge of the screen.
    <div className="-mx-4 overflow-x-auto px-4 pb-2">
      <div className="flex min-w-max gap-8">
        {columns.map((column, index) => {
          const link = linkOf(column, columns[index + 1]);
          const joins = index > 0 && linkOf(columns[index - 1], column) === "pairs";
          return (
            <div key={index} className="flex w-60 flex-col">
              <h2 className="mb-1.5 text-sm font-medium text-muted-foreground">{label(index, columns.length)}</h2>
              {/* Slots of the same height, however tall a card is, keep every match level with the middle of the two before it. */}
              <div className="grid flex-1 auto-rows-fr">
                {column.map((match, position) => (
                  <div key={match.match.id} className="relative flex flex-col justify-center py-1.5">
                    {joins && <span aria-hidden className={cn(line, "top-1/2 right-full w-4 border-t")} />}
                    {link && (
                      <span
                        aria-hidden
                        className={cn(
                          line,
                          "left-full",
                          link === "straight"
                            ? "top-1/2 w-8 border-t"
                            : position % 2 === 0
                              ? "top-1/2 bottom-0 w-4 rounded-tr-md border-t border-r"
                              : "top-0 bottom-1/2 w-4 rounded-br-md border-r border-b",
                        )}
                      />
                    )}
                    <MatchCard {...match} />
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const line = "pointer-events-none absolute border-foreground/30";
