"use client";

import Players from "@/components/Players";
import { useParams } from "next/navigation";

export default function Page() {
  const { slug } = useParams<{ slug: string }>();
  return <Players division_id={slug} />;
}
