"use client";
import { getDivision } from "@/backend/server";
import { Skeleton } from "@/components/ui/skeleton";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";

export default function Page() {
  const params = useParams<{ slug: string }>();

  const divisionQuery = useQuery({
    queryKey: ["divisions", params.slug],
    queryFn: () => getDivision(params.slug),
  });

  if (divisionQuery.isLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-8 font-[family-name:var(--font-geist-sans)]">
        <Skeleton className="mb-8 h-8 w-3/4" />
        <div className="flex w-full flex-row flex-wrap justify-center gap-8 md:w-1/2">
          {[...Array(3)].map((_, index) => (
            <Skeleton key={index} className="h-10 w-24" />
          ))}
        </div>
      </div>
    );
  }

  if (!divisionQuery.data) {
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
    <div className="flex flex-col items-center justify-center">
      <h1 className="mt-4 flex items-center justify-center text-center text-2xl font-bold">
        Spielklasse: {divisionQuery.data.name}{" "}
      </h1>
      <div className="mt-5 flex w-full flex-row flex-wrap items-center justify-center gap-8 md:w-1/2">
        <Link
          href={`/division/${divisionQuery.data.id}/players`}
          className="block rounded-sm bg-green-600 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:cursor-pointer hover:bg-green-700"
        >
          Spieler
        </Link>

        <Link
          href={`/division/${divisionQuery.data.id}/groups`}
          className="block rounded-sm bg-green-600 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:cursor-pointer hover:bg-green-700"
        >
          Gruppen
        </Link>
        <Link
          href={`/division/${divisionQuery.data.id}/ko`}
          className="block rounded-sm bg-green-600 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:cursor-pointer hover:bg-green-700"
        >
          KO
        </Link>
      </div>
    </div>
  );
}
