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
      <div className="flex min-h-screen flex-col items-center justify-center p-8 font-[family-name:var(--font-geist-sans)]">
        <Skeleton className="mb-8 h-8 w-3/4" />
        <div className="flex w-full flex-row flex-wrap items-center justify-center gap-8 md:w-1/2">
          {[...Array(6)].map((_, index) => (
            <Skeleton key={index} className="h-10 w-32" />
          ))}
        </div>
      </div>
    );
  }

  if (tournamentQuery.data?.length === 0) {
    return (
      <div className="grid min-h-screen place-items-center p-8 font-[family-name:var(--font-geist-sans)]">
        <div className="space-y-4 text-center">
          <h1 className="text-4xl font-bold text-red-600">404</h1>
          <p className="text-xl">Keine Daten gefunden</p>
          <button className="rounded-md bg-green-600 p-2 font-bold text-white transition-colors duration-200 hover:bg-green-700">
            <Link href="/">Geh zur Startseite</Link>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <h2 className="mt-4 flex w-full items-center justify-center text-2xl font-bold">
        {tournamentQuery.data && `Spielklassen von : ${tournamentQuery.data[0].name}`}
      </h2>
      <div className="mt-5 flex w-full flex-row flex-wrap items-center justify-center gap-8 md:w-1/2">
        {divisionsQuery.data &&
          divisionsQuery.data.map((division) => (
            <Link
              key={division.id}
              href={`/division/${division.id}`}
              className="block rounded-sm bg-green-600 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:cursor-pointer hover:bg-green-700"
            >
              {division?.name}
            </Link>
          ))}
      </div>
    </div>
  );
}
