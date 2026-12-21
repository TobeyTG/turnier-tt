import { formatDate } from "@/utils/format";

export interface CertificateProps {
  tournament: { name: string; place?: string | null };
  division: { name: string; date?: string | null };
  place: number;
  player: { first_name: string; last_name: string; club?: string | null };
}

/** One A4 certificate. */
export function Certificate({ tournament, division, place, player }: CertificateProps) {
  return (
    <article
      aria-label="Urkunde"
      className="mx-auto mb-8 flex aspect-[1/1.414] max-w-xl break-after-page flex-col items-center justify-center gap-6 border bg-white p-12 text-center print:mb-0 print:max-w-none print:border-0"
    >
      <p className="text-lg text-muted-foreground">{tournament.name}</p>
      <h1 className="font-heading text-5xl font-semibold tracking-wide">Urkunde</h1>
      <p className="text-3xl font-semibold">
        {player.first_name} {player.last_name}
      </p>
      {player.club && <p className="text-lg">{player.club}</p>}
      <p className="text-lg">belegte in der Spielklasse</p>
      <p className="text-2xl font-semibold">{division.name}</p>
      <p className="text-lg">den</p>
      <p className="font-heading text-6xl font-semibold">{place}. Platz</p>
      <p className="mt-8 text-muted-foreground">
        {[tournament.place, formatDate(division.date)].filter(Boolean).join(", ")}
      </p>
    </article>
  );
}
