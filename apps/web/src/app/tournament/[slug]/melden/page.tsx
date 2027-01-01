import Breadcrumbs from "@/components/Breadcrumbs";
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
    <>
      <PageHeader
        breadcrumbs={<Breadcrumbs tournamentId={slug} />}
        title="Ergebnis melden"
        description="Nach dem Spiel: Sätze eintragen, der Gegner bestätigt."
      />
      <div className="max-w-md">
        <Report tournamentId={slug} initialPin={pin} />
      </div>
    </>
  );
}
