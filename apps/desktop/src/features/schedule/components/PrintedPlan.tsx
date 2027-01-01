import { useSuspenseQuery } from "@tanstack/react-query";
import { matchName, stageLabel } from "@/features/matches/lib/status";
import { finishedMatchesQuery, openMatchesQuery } from "@/queries";
import { dayFormat } from "../lib/formatTime";
import { paperBlocks } from "../lib/grid";

const dayOf = (at: string | undefined) => at?.slice(0, 10);

/** The Zeitplan for the wall. Not a table: WebKit would split its rows across two pages. */
export function PrintedPlan() {
  const { data: open } = useSuspenseQuery(openMatchesQuery);
  const { data: finished } = useSuspenseQuery(finishedMatchesQuery);
  const planned = [...open, ...finished].filter((m) => m.match.planned_at);
  const rowsOf = (matches: typeof planned) => [...new Set(matches.map((m) => m.match.planned_at!))].toSorted();
  const all = rowsOf(planned);
  const severalDays = dayOf(all[0]) !== dayOf(all.at(-1));
  if (all.length === 0) return <p className="text-muted-foreground">Noch kein Zeitplan.</p>;

  return (
    <div className="space-y-8 text-xs">
      {paperBlocks(planned).map((tables) => {
        const columns = { gridTemplateColumns: `3rem repeat(${tables.length}, minmax(0, 1fr))` };
        const rows = rowsOf(planned.filter((m) => tables.includes(m.match.planned_table!)));
        return (
          <section key={tables[0]} aria-label="Zeitplan">
            {rows.map((at, index) => (
              // The head is part of the first row, so it never stands alone at the end of a page.
              <div key={at} className="break-inside-avoid pb-1">
                {dayOf(at) !== dayOf(rows[index - 1]) && (
                  <>
                    {severalDays && (
                      <h2 className="pt-3 pb-1 text-sm font-semibold">{dayFormat.format(new Date(at))}</h2>
                    )}
                    <div className="grid gap-1 pb-1 text-center font-medium" style={columns}>
                      <span />
                      {tables.map((table) => (
                        <span key={table}>Tisch {table}</span>
                      ))}
                    </div>
                  </>
                )}
                <div className="grid gap-1" style={columns}>
                  <span className="self-center font-semibold tabular-nums">{at.slice(11)}</span>
                  {tables.map((table) => {
                    const match = planned.find((m) => m.match.planned_at === at && m.match.planned_table === table);
                    if (!match) return <div key={table} className="rounded-md border border-dashed" />;
                    return (
                      <div key={table} className="rounded-md border px-2 py-1 wrap-anywhere">
                        {/* The table again, as later pages do not repeat the head. */}T{table} · {match.division?.name}{" "}
                        · {stageLabel(match)}
                        <div className="text-sm font-semibold">{matchName(match)}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}
