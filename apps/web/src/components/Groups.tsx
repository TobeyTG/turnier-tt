"use client";

import { useQuery } from "@tanstack/react-query";
import { getDivision, getGroupsWithDataByDivisionId } from "@/backend/server";
import { Empty, Loading } from "@/components/Page";
import Group from "./Group";

export default function Groups({ division_id }: { division_id: string }) {
  const { data, isPending } = useQuery({
    queryKey: ["groups", division_id],
    queryFn: () => getGroupsWithDataByDivisionId(division_id),
    refetchOnWindowFocus: false,
  });

  const division = useQuery({ queryKey: ["divisions", division_id], queryFn: () => getDivision(division_id) });

  if (isPending) return <Loading />;
  if (!data?.length)
    return <Empty title="Noch keine Gruppen">Die Gruppen erscheinen, sobald sie ausgelost sind.</Empty>;

  return (
    <div className="grid gap-x-10 gap-y-8 *:min-w-0 md:grid-cols-2">
      {data.map((group) => (
        <Group
          key={group.group.id}
          group={group.group}
          qualifying={division.data?.qualifying_places ?? 0}
          players={group.players.map((player) => player.player)}
          matches={group.matches}
        />
      ))}
    </div>
  );
}
