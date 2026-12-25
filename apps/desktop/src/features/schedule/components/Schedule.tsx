import { useSuspenseQuery } from "@tanstack/react-query";
import { divisionsQuery, openMatchesQuery } from "@/queries";
import { divisionStart } from "../lib/forecast";
import { useForecast } from "../hooks/useForecast";
import { formatTime } from "../lib/formatTime";

export function ClassSummary() {
  const { data: divisions } = useSuspenseQuery(divisionsQuery);
  const { data: open } = useSuspenseQuery(openMatchesQuery);
  const plan = useForecast();
  return (
    <div className="flex flex-col gap-10 text-sm">
      <section>
        <h2 className="mb-2 font-heading text-lg font-semibold">Spielklassen</h2>
        <table className="w-full tabular-nums" aria-label="Spielklassen im Zeitplan">
          <thead className="text-left text-xs text-muted-foreground">
            <tr>
              <th className="py-1 font-normal">Klasse</th>
              <th className="py-1 font-normal">Beginn</th>
              <th className="py-1 font-normal">Offene Spiele</th>
              <th className="py-1 font-normal">Voraussichtlich fertig</th>
            </tr>
          </thead>
          <tbody>
            {divisions.map((division) => {
              const end = plan.ends.get(division.id);
              const left = open.filter((m) => m.match.division_id === division.id && plan.matches.has(m.match.id));
              return (
                <tr key={division.id} className="border-t">
                  <td className="py-1.5 font-medium">{division.name}</td>
                  <td className="py-1.5">{divisionStart(division) ? formatTime(divisionStart(division)) : "–"}</td>
                  <td className="py-1.5">{left.length}</td>
                  <td className="py-1.5">
                    {end ? formatTime(end) : "–"}
                    {plan.estimatedKo.has(division.id) && (
                      <span className="text-muted-foreground"> · mit geschätztem KO</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
