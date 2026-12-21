import { PageHeader } from "@/components/Page";
import Report from "@/components/Report";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ pin?: string }>;
}) {
  const { slug } = await params;
  const { pin } = await searchParams;
  return (
    <div className="mx-auto max-w-md">
      <PageHeader title="Ergebnis melden" description="Nach dem Spiel: Sätze eintragen, der Gegner bestätigt." />
      <Report tournamentId={slug} initialPin={pin} />
    </div>
  );
}
