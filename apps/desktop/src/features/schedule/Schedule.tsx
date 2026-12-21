import { useSuspenseQuery } from "@tanstack/react-query";
import { stageLabel } from "@/features/matches/status";
import { divisionsQuery, openMatchesQuery } from "@/queries";
import { playerName } from "@/utils/format";
import { divisionStart } from "./forecast";
import { formatTime, useForecast } from "./useForecast";

export function ScheduleView() {
  const { data: divisions } = useSuspenseQuery(divisionsQuery);
  const { data: open } = useSuspenseQuery(openMatchesQuery);
  const plan = useForecast();
  const rows = open
    .flatMap((m) => {
      const planned = plan.matches.get(m.match.id);
      return planned ? [{ m, planned }] : [];
    })
    .toSorted((a, b) => a.planned.start - b.planned.start || a.planned.table - b.planned.table);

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

      <section>
        <h2 className="mb-2 font-heading text-lg font-semibold">Ablauf</h2>
        {rows.length === 0 ? (
          <p className="text-muted-foreground">Keine offenen Spiele.</p>
        ) : (
          <table className="w-full tabular-nums" aria-label="Ablauf">
            <thead className="text-left text-xs text-muted-foreground">
              <tr>
                <th className="py-1 font-normal">Zeit</th>
                <th className="py-1 font-normal">Tisch</th>
                <th className="py-1 font-normal">Klasse</th>
                <th className="py-1 font-normal">Spiel</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ m, planned }) => (
                <tr key={m.match.id} className="break-inside-avoid border-t">
                  <td className="py-1.5">{m.match.table_name ? "läuft" : formatTime(planned.start)}</td>
                  <td className="py-1.5">{planned.table}</td>
                  <td className="py-1.5">
                    {m.division?.name} · {stageLabel(m)}
                  </td>
                  <td className="py-1.5">
                    {m.player1 && m.player2
                      ? `${playerName(m.player1, m.partner1)} – ${playerName(m.player2, m.partner2)}`
                      : "steht noch nicht fest"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
