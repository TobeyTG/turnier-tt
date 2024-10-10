import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Division } from "@/types/db";
import LoadingIndicator from "@/components/LoadingIndicator";
import { useDivisionStore } from "@/hooks/state";
import { getDivisionByID, getDivisions } from "@/backend/division";
import { useQuery } from "@tanstack/react-query";

export const Route = createFileRoute("/division/list")({
  component: DivisionList,
});

function DivisionList() {
  const navigate = useNavigate();

  const openDivision = async (id: number) => {
    const division = await getDivisionByID(id);
    useDivisionStore.setState({ division: division });
    navigate({ to: "/division/page" });
  };

  const divisionQuery = useQuery({
    queryKey: ["divisions"],
    queryFn: getDivisions,
  });

  if (divisionQuery.isLoading) {
    return <LoadingIndicator />;
  }

  if (divisionQuery.isError) {
    return <div>Error...</div>;
  }

  if (!divisionQuery.data) {
    return <div>No data...</div>;
  }

  return (
    <main className="base-font min-w-screen flex min-h-[calc(100vh-102px)] flex-col items-center bg-gray-50 p-10">
      <h1 className="header-font mb-4 text-2xl font-bold">Spielklasse öffnen</h1>
      <ul className="flex flex-col gap-2">
        {divisionQuery.data.map((division: Division) => (
          <button key={division.id} onClick={async () => await openDivision(division.id)}>
            <li className="rounded bg-green-600 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-green-700">
              {division.name}
            </li>
          </button>
        ))}
      </ul>
    </main>
  );
}
