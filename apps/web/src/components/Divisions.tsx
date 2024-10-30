"use client";

import { fetchDivisions, getTournament } from "@/backend/server";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";

interface DivisionsProps {
  id: string;
}

export default function Divisions({ id }: DivisionsProps) {
  const divisionsQuery = useQuery({
    queryKey: ["divisions", id],
    queryFn: () => fetchDivisions(id),
  });

  const tournamentQuery = useQuery({
    queryKey: ["tournament", id],
    queryFn: () => getTournament(id),
  });

  if (!divisionsQuery.data || !tournamentQuery.data) {
    return (
      <div className="grid place-items-center min-h-screen p-8 font-[family-name:var(--font-geist-sans)]">
        <h1 className="header-font text-2xl">Loading...</h1>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <h2 className="flex font-bold items-center justify-center text-2xl w-full">
        Spielklassen von {tournamentQuery.data[0].name}
      </h2>
      <div className="flex flex-row flex-wrap md:w-1/2 items-center justify-center mt-5 gap-8 w-full">
        {divisionsQuery.data.map((division) => (
          <Link
            key={division.id}
            href={`/division/${division.id}`}
            className="block  rounded bg-green-600 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-green-700 hover:cursor-pointer"
          >
            {division?.name}
          </Link>
        ))}
      </div>
    </div>
  );
}
