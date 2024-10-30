import { fetchTournaments } from "@/backend/server";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";

export default function Tournaments() {
  const { data } = useQuery({
    queryKey: ["tournaments"],
    queryFn: fetchTournaments,
  });

  if (!data) {
    return (
      <div className="grid place-items-center min-h-screen p-8 font-[family-name:var(--font-geist-sans)]">
        <h1 className="header-font text-2xl">Loading...</h1>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {data.map((tournament) => (
        <div key={tournament.uuid} className="flex flex-col gap-4 items-center text-black">
          <Link
            className="block w-full rounded bg-green-600 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-green-700 hover:cursor-pointer"
            href={`/tournament/${tournament.uuid}`}
          >
            Turnier {tournament?.name}
          </Link>
        </div>
      ))}
    </div>
  );
}
