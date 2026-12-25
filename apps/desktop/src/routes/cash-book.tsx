import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { euro } from "@/features/cash/lib/rows";
import { useCashRows } from "@/features/cash/hooks/useCashRows";
import { tournamentQuery } from "@/queries";
import { playerName } from "@/utils/format";

/** Every payment in the order it came in, for counting the cash at the end of the day. */
export const Route = createFileRoute("/cash-book")({
  component: CashBook,
});

const time = new Intl.DateTimeFormat("de-DE", { dateStyle: "short", timeStyle: "short" });

function CashBook() {
  const { data: tournament } = useSuspenseQuery(tournamentQuery);
  const all = useCashRows();
  const rows = all.filter((r) => r.player.paid).toSorted((a, b) => (a.player.paid_at ?? 0) - (b.player.paid_at ?? 0));
  const open = all.reduce((sum, r) => sum + r.open, 0);
  const [now] = useState(() => new Date());
  const amounts = rows.map((r) => r.player.paid_amount ?? r.due);
  const running = amounts.map((_, i) => amounts.slice(0, i + 1).reduce((a, b) => a + b, 0));
  const total = running.at(-1) ?? 0;

  return (
    <div className="p-8 print:p-0">
      <div className="mb-6 flex justify-end print:hidden">
        <Button onClick={() => window.print()}>
          <Printer />
          Drucken
        </Button>
      </div>
      <article className="mx-auto flex w-[190mm] flex-col gap-4 text-[10pt] text-black">
        <header className="flex items-end justify-between border-b-2 border-black pb-2">
          <h1 className="text-[16pt] font-bold">Kassenbuch</h1>
          <p>
            {tournament.name} · Stand {time.format(now)}
          </p>
        </header>
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-black text-left [&>th]:py-1 [&>th]:font-medium">
              <th>Zeit</th>
              <th>Spieler</th>
              <th>Verein</th>
              <th className="text-right">Betrag</th>
              <th className="text-right">Kasse</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              return (
                <tr key={r.player.id} className="border-b border-black/30 [&>td]:py-0.5">
                  <td className="tabular-nums">{r.player.paid_at ? time.format(r.player.paid_at * 1000) : ""}</td>
                  <td>{playerName(r.player)}</td>
                  <td>{r.player.club}</td>
                  <td className="text-right tabular-nums">{euro.format(amounts[i])}</td>
                  <td className="text-right tabular-nums">{euro.format(running[i])}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="flex justify-between border-t-2 border-black pt-2 font-bold">
          <span>{rows.length} Zahlungen</span>
          <span>Kassenbestand {euro.format(total)}</span>
        </p>
        {open > 0 && <p>Noch offen: {euro.format(open)}</p>}
      </article>
    </div>
  );
}
