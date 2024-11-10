import { getDivisions } from "@/backend/division";
import { getGroupsByDivisionId } from "@/backend/group";
import GroupComponent from "@/components/Group/Group";
import KoTree from "@/components/KO/KoTree";
import { Progress } from "@/components/ui/progress";
import { Division } from "@/types/db";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useRef } from "react";

export const Route = createFileRoute("/show-results")({
  component: ShowResults,
});

function ShowResults() {
  const [selectedDivision, setSelectedDivision] = useState<Division>();
  const [currentPage, setCurrentPage] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const itemsPerPage = 4;
  const lastTimeRef = useRef<number | null>(null);

  const divisionQuery = useQuery({
    queryKey: ["divisions"],
    queryFn: getDivisions,
  });

  const divisions = useMemo(() => divisionQuery.data || [], [divisionQuery.data]);

  const groupsQuery = useQuery({
    queryKey: ["groups", selectedDivision?.id],
    queryFn: () => (selectedDivision ? getGroupsByDivisionId(selectedDivision.id) : Promise.resolve([])),
    enabled: !!selectedDivision,
  });

  const groups = groupsQuery.data || [];
  const totalPages = Math.ceil(groups.length / itemsPerPage);

  useEffect(() => {
    if (divisions.length > 0) {
      setSelectedDivision(divisions[0]);
    }
  }, [divisions]);

  useEffect(() => {
    const updateProgress = (timestamp: number) => {
      if (lastTimeRef.current !== null) {
        const delta = (timestamp - lastTimeRef.current) / 1000;
        setSeconds((prevSeconds) => (prevSeconds + delta) % 60);
      }
      lastTimeRef.current = timestamp;
      requestAnimationFrame(updateProgress);
    };

    const animationFrame = requestAnimationFrame(updateProgress);

    return () => cancelAnimationFrame(animationFrame);
  }, []);

  useEffect(() => {
    if (seconds >= 30) {
      if (currentPage < totalPages - 1) {
        setCurrentPage((prevPage) => prevPage + 1);
      } else {
        const currentIndex = divisions.findIndex((div) => div.id === selectedDivision?.id);
        if (currentIndex < divisions.length - 1) {
          setSelectedDivision(divisions[currentIndex + 1]);
        } else {
          setSelectedDivision(divisions[0]);
        }
        setCurrentPage(0);
      }
      setSeconds(0);
    }
  }, [seconds, currentPage, totalPages, divisions, selectedDivision]);

  const displayedGroups = groups.slice(currentPage * itemsPerPage, (currentPage + 1) * itemsPerPage);

  return (
    <div className="fixed left-0 top-0 z-50 h-screen w-screen bg-gray-50">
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
        <Progress value={(seconds / 30) * 100} className="w-[60%] bg-gray-300" />
      </div>
    </div>
  );
}
