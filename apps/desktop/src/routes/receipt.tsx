import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { euro } from "@/features/cash/lib/rows";
import { useCashRows } from "@/features/cash/hooks/useCashRows";
import { tournamentQuery } from "@/queries";
import { playerName } from "@/utils/format";

/** A receipt for one player, or a collective one for everyone a club paid for. */
export const Route = createFileRoute("/receipt")({
  validateSearch: z.object({ players: z.coerce.string() }),
  component: Receipt,
});

function Receipt() {
  const { players } = Route.useSearch();
  const ids = new Set(players.split(",").map(Number));
  const { data: tournament } = useSuspenseQuery(tournamentQuery);
  const rows = useCashRows().filter((r) => ids.has(r.player.id) && r.player.paid);
  const paid = (r: (typeof rows)[number]) => r.player.paid_amount ?? r.due;
  const total = rows.reduce((sum, r) => sum + paid(r), 0);
  const clubs = [...new Set(rows.map((r) => r.player.club))];
  const from = rows.length === 1 ? playerName(rows[0].player) : (clubs.length === 1 && clubs[0]) || "";

  if (rows.length === 0) return <p className="p-8">Hier ist nichts bezahlt.</p>;

  return (
    <div className="p-8 print:p-0">
      <div className="mb-6 flex justify-end print:hidden">
        <Button onClick={() => window.print()}>
          <Printer />
          Drucken
        </Button>
      </div>
      <article className="mx-auto flex w-[150mm] flex-col gap-5 text-[10pt] text-black">
        <header className="flex items-end justify-between border-b-2 border-black pb-2">
          <h1 className="text-[16pt] font-bold">{rows.length > 1 ? "Sammelquittung" : "Quittung"}</h1>
          <p>{tournament.name}</p>
        </header>
        <p>
          Erhalten von <strong>{from}</strong>
        </p>
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-black text-left [&>th]:py-1 [&>th]:font-medium">
              {rows.length > 1 && <th>Spieler</th>}
              <th>Startgeld für</th>
              <th className="text-right">Betrag</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.player.id} className="border-b border-black/30 align-top [&>td]:py-1">
                {rows.length > 1 && <td>{playerName(r.player)}</td>}
                <td>
                  {r.fees.map((f) => f.name).join(", ")}
                  {r.player.late && " (Nachmeldung)"}
                </td>
                <td className="text-right tabular-nums">{euro.format(paid(r))}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-bold [&>td]:pt-2">
              <td colSpan={rows.length > 1 ? 2 : 1}>Summe</td>
              <td className="text-right tabular-nums">{euro.format(total)}</td>
            </tr>
          </tfoot>
        </table>
        <p>Betrag dankend erhalten.</p>
        <div className="mt-10 flex justify-between gap-10">
          <p className="flex-1 border-t border-black pt-1">Ort, Datum</p>
          <p className="flex-1 border-t border-black pt-1">Unterschrift Turnierleitung</p>
        </div>
      </article>
    </div>
  );
}
