"use client";

import { fetchDivisions } from "@/backend/server";
import { useQuery } from "@tanstack/react-query";

interface DivisionsProps {
  id: string;
}

export default function Divisions({ id }: DivisionsProps) {
  const { data } = useQuery({
    queryKey: ["divisions", id],
    queryFn: () => fetchDivisions(id),
  });
  if (!data) {
    return (
      <div className="grid place-items-center min-h-screen p-8 font-[family-name:var(--font-geist-sans)]">
        <h1 className="header-font text-2xl">Loading...</h1>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      {data.map((division) => (
        <div key={division.id} className="flex flex-col gap-4 items-center text-black">
          <h1 className="header-font text-2xl">Spielklasse {division?.name}</h1>
          <p>Typ: {division?.division_type}</p>
          <p>Geschlecht: {division?.gender}</p>
          <p>
            Geburtsjahr:
            {division?.birth_year_from}-{division?.birth_year_till}
          </p>
          <p>Datum: {(new Date(division?.date ?? ""), "dd.MM.yyyy")}</p>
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
        </div>
      ))}
    </div>
  );
}
