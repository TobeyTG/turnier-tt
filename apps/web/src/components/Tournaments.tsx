"use client";

import { fetchTournaments } from "@/backend/server";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Skeleton } from "@/components/ui/skeleton";

export default function Tournaments() {
  const { data, isLoading } = useQuery({
    queryKey: ["tournaments"],
    queryFn: fetchTournaments,
  });

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4 p-8 font-[family-name:var(--font-geist-sans)]">
        <h1 className="mb-4 text-center text-2xl font-bold">Turniere</h1>
        {[...Array(1)].map((_, index) => (
          <Skeleton key={index} className="h-12 w-full rounded-sm" />
        ))}
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="grid place-items-center p-8 font-[family-name:var(--font-geist-sans)]">
        <div className="space-y-4 text-center">
          <h1 className="text-2xl font-bold">Keine Turniere gefunden</h1>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 p-8 font-[family-name:var(--font-geist-sans)]">
      {data.map((tournament) => (
        <div key={tournament.uuid} className="flex flex-col items-center gap-4 text-black">
          <Link
            className="block w-full rounded-sm bg-green-600 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:cursor-pointer hover:bg-green-700"
            href={`/tournament/${tournament.uuid}`}
          >
            Turnier {tournament?.name}
          </Link>
        </div>
      ))}
    </div>
  );
}
