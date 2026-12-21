"use client";

import { fetchTournaments } from "@/backend/server";
import { useQuery } from "@tanstack/react-query";
import { Empty, LinkList, Loading } from "@/components/Page";

export default function Tournaments() {
  const { data, isLoading } = useQuery({
    queryKey: ["tournaments"],
    queryFn: fetchTournaments,
  });

  if (isLoading) return <Loading rows={2} />;
  if (!data?.length) return <Empty title="Gerade läuft kein Turnier" />;

  return (
    <LinkList
      items={data.map((tournament) => ({
        href: `/tournament/${tournament.uuid}`,
        label: tournament.name,
        meta: tournament.place,
      }))}
    />
  );
}
