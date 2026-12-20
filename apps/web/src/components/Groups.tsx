"use client";

import { useQuery } from "@tanstack/react-query";
import { getDivision, getGroupsWithDataByDivisionId } from "@/backend/server";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import Group from "./Group";
import Link from "next/link";

interface GroupsProps {
  division_id: string;
}

export default function Groups({ division_id }: GroupsProps) {
  const divisionQuery = useQuery({
    queryKey: ["division", division_id],
    queryFn: () => getDivision(division_id),
    refetchOnWindowFocus: false,
  });

  const groupsDataQuery = useQuery({
    queryKey: ["groups", division_id],
    queryFn: () => getGroupsWithDataByDivisionId(division_id),
    refetchOnWindowFocus: false,
  });

  if (groupsDataQuery.isLoading || divisionQuery.isLoading) {
    return <LoadingSkeleton />;
  }

  if (!groupsDataQuery.data || !divisionQuery.data) {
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
    <div className="container mx-auto px-4 py-8">
      <h2 className="mb-4 flex w-full items-center justify-center text-center text-2xl font-bold">
        Gruppen von {divisionQuery.data?.name}
      </h2>
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
        {groupsDataQuery.data?.map((group) => (
          <Group
            key={group.group.id}
            group={group.group}
            players={group.players.map((player) => player.player)}
            matches={group.matches}
          />
        ))}
      </div>
    </div>
  );
}

const LoadingSkeleton = () => (
  <div className="container mx-auto px-4 py-8">
    <Card className="mb-8">
      <CardHeader>
        <Skeleton className="mx-auto h-9 w-[300px]" />
      </CardHeader>
    </Card>
    <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
      {[...Array(4)].map((_, index) => (
        <Card key={index}>
          <CardHeader>
            <Skeleton className="h-6 w-[200px]" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-[300px] w-full" />
          </CardContent>
        </Card>
      ))}
    </div>
  </div>
);
