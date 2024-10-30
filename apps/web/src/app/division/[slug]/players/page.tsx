"use client";

import { getDivision } from "@/backend/server";
import Players from "@/components/Players";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";

export default function Page() {
  const params = useParams<{ slug: string }>();
  const divisionQuery = useQuery({
    queryKey: ["divisions", params.slug],
    queryFn: () => getDivision(params.slug),
  });

  if (!divisionQuery.data) {
    return (
      <div className="grid place-items-center min-h-screen p-8 font-[family-name:var(--font-geist-sans)]">
        <h1 className="header-font text-2xl">Loading...</h1>
      </div>
    );
  }

  return (
    <div className="flex flex-col justify-center items-center">
      <Players division_id={divisionQuery.data.id} />
    </div>
  );
}
