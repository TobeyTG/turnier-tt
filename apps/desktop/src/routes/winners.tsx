import { useRef } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Copy, Printer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useRanking } from "@/features/print/hooks/useRanking";
import { divisionsQuery, tournamentQuery } from "@/queries";
import { formatDate } from "@/utils/format";

/** Places 1–4 of every decided class, for the notice board, the press or the club website. */
export const Route = createFileRoute("/winners")({
  component: Winners,
});

function Winners() {
  const { data: tournament } = useSuspenseQuery(tournamentQuery);
  const { data: divisions } = useSuspenseQuery(divisionsQuery);
  const list = useRef<HTMLElement>(null);

  return (
    <div className="p-8 print:p-0">
      <div className="mb-6 flex justify-end gap-2 print:hidden">
        <Button
          variant="outline"
          onClick={async () => {
            await navigator.clipboard.writeText(list.current?.innerText ?? "");
            toast.success("Siegerliste kopiert");
          }}
        >
          <Copy />
          Als Text kopieren
        </Button>
        <Button onClick={() => window.print()}>
          <Printer />
          Drucken
        </Button>
      </div>
      <article ref={list} className="mx-auto flex w-[190mm] flex-col gap-6 text-[11pt] text-black">
        <header className="border-b-2 border-black pb-2">
          <h1 className="text-[18pt] font-bold">Siegerliste</h1>
          <p>{[tournament.name, tournament.place].filter(Boolean).join(", ")}</p>
        </header>
        {divisions.map((d) => (
          <DivisionWinners key={d.id} divisionId={d.id} />
        ))}
      </article>
    </div>
  );
}

function DivisionWinners({ divisionId }: { divisionId: number }) {
  const { division, ranked } = useRanking(divisionId, 4);
  if (ranked.length === 0) return null;
  return (
    <section aria-label={division.name} className="break-inside-avoid">
      <h2 className="mb-1 text-[13pt] font-bold">
        {division.name}
        {division.date && <span className="font-normal"> · {formatDate(division.date)}</span>}
      </h2>
      <ol>
        {ranked.map(({ place, players }, index) => (
          <li key={index}>
            {place}. {players.map((p) => `${p.first_name} ${p.last_name}`).join(" / ")}
            {players[0].club && ` (${[...new Set(players.map((p) => p.club))].join(" / ")})`}
          </li>
        ))}
      </ol>
    </section>
  );
}
