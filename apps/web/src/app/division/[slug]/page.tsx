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
      <div className="flex flex-col items-center justify-center min-h-screen p-8 font-[family-name:var(--font-geist-sans)]">
        <Skeleton className="h-8 w-3/4 mb-8" />
        <div className="flex flex-row flex-wrap md:w-1/2 justify-center gap-8 w-full">
          {[...Array(3)].map((_, index) => (
            <Skeleton key={index} className="h-10 w-24" />
          ))}
        </div>
      </div>
    );
  }

  if (!divisionQuery.data) {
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
    <div className="flex flex-col items-center justify-center">
      <h1 className="flex items-center justify-center font-bold text-2xl mt-4 text-center">
        Spielklasse: {divisionQuery.data.name}{" "}
      </h1>
      <div className="flex flex-row flex-wrap md:w-1/2 justify-center mt-5 gap-8 w-full items-center">
        <Link
          href={`/division/${divisionQuery.data.id}/players`}
          className="block  rounded bg-green-600 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-green-700 hover:cursor-pointer"
        >
          Spieler
        </Link>

        <Link
          href={`/division/${divisionQuery.data.id}/groups`}
          className="block  rounded bg-green-600 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-green-700 hover:cursor-pointer"
        >
          Gruppen
        </Link>
        <Link
          href={`/division/${divisionQuery.data.id}/ko`}
          className="block  rounded bg-green-600 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-green-700 hover:cursor-pointer"
        >
          KO
        </Link>
      </div>
    </div>
  );
}
