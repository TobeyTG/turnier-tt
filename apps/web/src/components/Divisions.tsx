"use client";

import { fetchDivisions, getTournament } from "@/backend/server";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Skeleton } from "./ui/skeleton";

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

  if (tournamentQuery.isLoading || divisionsQuery.isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-8 font-[family-name:var(--font-geist-sans)]">
        <Skeleton className="h-8 w-3/4 mb-8" />
        <div className="flex flex-row flex-wrap md:w-1/2 items-center justify-center gap-8 w-full">
          {[...Array(6)].map((_, index) => (
            <Skeleton key={index} className="h-10 w-32" />
          ))}
        </div>
      </div>
    );
  }

  if (tournamentQuery.data?.length === 0) {
    return (
      <div className="grid place-items-center min-h-screen p-8 font-[family-name:var(--font-geist-sans)]">
        <div className="text-center space-y-4">
          <h1 className="text-4xl font-bold text-red-600">404</h1>
          <p className="text-xl">Keine Daten gefunden</p>
          <button className="font-bold bg-green-600 text-white p-2 rounded-md transition-colors duration-200 hover:bg-green-700">
            <Link href="/">Geh zur Startseite</Link>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <h2 className="flex font-bold items-center justify-center text-2xl w-full mt-4">
        {tournamentQuery.data && `Spielklassen von : ${tournamentQuery.data[0].name}`}
      </h2>
      <div className="flex flex-row flex-wrap md:w-1/2 items-center justify-center mt-5 gap-8 w-full">
        {divisionsQuery.data &&
          divisionsQuery.data.map((division) => (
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
