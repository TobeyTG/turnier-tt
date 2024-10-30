"use client";
import { getGroupsAndPlayers } from "@/backend/server";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "./ui/card";

interface Group {
  division_id: string;
}

export default function Groups({ division_id }: Group) {
  const playerGroupQuery = useQuery({
    queryKey: ["groups", division_id],
    queryFn: () => getGroupsAndPlayers(division_id),
  });

  console.log(playerGroupQuery.data);

  if (!playerGroupQuery.data) {
    return (
      <div className="grid place-items-center min-h-screen p-8">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 rounded-full border-4 border-primary border-t-transparent animate-spin"></div>
              <h2 className="text-2xl font-semibold">Loading...</h2>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <h1>Groups{division_id}</h1>
      {playerGroupQuery.data.map((group) => {
        return (
          <div key={group.id}>
            <h2>{group.name}</h2>
            <ul>
              {group.players.map((player) => {
                return (
                  <li key={player.player.id}>
                    {player.player.first_name} {player.player.last_name}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
