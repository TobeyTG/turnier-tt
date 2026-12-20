"use client";

import Groups from "@/components/Groups";
import { useParams } from "next/navigation";

export default function Page() {
  const params = useParams<{ slug: string }>();

  return (
    <div className="flex flex-col items-center justify-center">
      <Groups division_id={params.slug} />
    </div>
  );
}
