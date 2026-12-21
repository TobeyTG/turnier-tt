"use client";

import Groups from "@/components/Groups";
import { useParams } from "next/navigation";

export default function Page() {
  const { slug } = useParams<{ slug: string }>();
  return <Groups division_id={slug} />;
}
