import { getDivisions } from "@/backend/division";
import { getGroupsByDivisionId } from "@/backend/group";
import GroupComponent from "@/components/Group/Group";
import KoTree from "@/components/KO/KoTree";
import { Division } from "@/types/db";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/show-results")({
  component: ShowResults,
});

const SLIDE_MS = 30_000;

function ShowResults() {
  const [divisionIndex, setDivisionIndex] = useState(0);
  const [currentPage, setCurrentPage] = useState(0);
  const itemsPerPage = 4;

  const divisionQuery = useQuery({
    queryKey: ["divisions"],
    queryFn: getDivisions,
  });

  const divisions = divisionQuery.data ?? [];
  const selectedDivision: Division | undefined = divisions[divisionIndex % Math.max(divisions.length, 1)];

  const groupsQuery = useQuery({
    queryKey: ["groups", selectedDivision?.id],
    queryFn: () => (selectedDivision ? getGroupsByDivisionId(selectedDivision.id) : Promise.resolve([])),
    enabled: !!selectedDivision,
  });

  const groups = groupsQuery.data || [];
  const totalPages = Math.ceil(groups.length / itemsPerPage);

  useEffect(() => {
    const id = setTimeout(() => {
      if (currentPage < totalPages - 1) {
        setCurrentPage(currentPage + 1);
      } else {
        setDivisionIndex(divisionIndex + 1);
        setCurrentPage(0);
      }
    }, SLIDE_MS);
    return () => clearTimeout(id);
  }, [currentPage, totalPages, divisionIndex]);

  const displayedGroups = groups.slice(currentPage * itemsPerPage, (currentPage + 1) * itemsPerPage);

  return (
    <div className="fixed top-0 left-0 z-50 h-screen w-screen bg-gray-50">
      <h1 className="header-font flex w-full items-center justify-center p-8 text-center text-3xl font-bold text-green-600">
        {selectedDivision?.name}
      </h1>
      <div className="mt-4 flex flex-row flex-wrap justify-around gap-20 p-4">
        {selectedDivision && selectedDivision.phase === "ko" ? (
          <KoTree selectedDivision={selectedDivision} />
        ) : (
          displayedGroups.map((group) => <GroupComponent key={group.id} groupID={group.id} />)
        )}
      </div>
      <div className="mt-20 flex flex-row items-center justify-center">
        <div className="h-2 w-[60%] overflow-hidden rounded-full bg-gray-300">
          <div key={`${divisionIndex}-${currentPage}`} className="h-full animate-slide-progress bg-primary" />
        </div>
      </div>
    </div>
  );
}
