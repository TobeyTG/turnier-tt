import { createFileRoute } from "@tanstack/react-router";
import { useDivisionStore } from "@/hooks/state";
import { format } from "date-fns";

export const Route = createFileRoute("/division/page")({
  component: DivisionPage,
});

function DivisionPage() {
  const division = useDivisionStore((state) => state.division);
  return (
    <main className="base-font min-w-screen flex min-h-[calc(100vh-102px)] flex-col items-center">
      <h1 className="header-font text-2xl">Spielklasse {division?.name}</h1>
      <p>Typ: {division?.division_type}</p>
      <p>Geschlecht: {division?.gender}</p>
      <p>
        Geburtsjahr:
        {division?.birth_year_from}-{division?.birth_year_till}
      </p>
      <p>Datum: {format(new Date(division?.date ?? ""), "dd.MM.yyyy")}</p>
      <p>Startzeit: {division?.time}</p>
      <p>
        TTR: {division?.ttr_from}-{division?.ttr_until}
      </p>
      <p>Gewinnsätze: {division?.win_sets}</p>
      <p>Startgeld: {division?.start_money}</p>
      <p>Nachmeldegebühr: {division?.late_registration_fee}</p>
      <p>Siegpunkte: {division?.winning_points}</p>
      <p>KO Runden: {division?.ko_rounds}</p>
      <p>3. Platz im KO ausspielen: {String(division?.play_out_third_place)}</p>
      <p>im KO alle Plätze ausspielen: {String(division?.play_out_all_ko_places)}</p>
      <p>mit KO trostrunde: {String(division?.ko_troust_round)}</p>
    </main>
  );
}
