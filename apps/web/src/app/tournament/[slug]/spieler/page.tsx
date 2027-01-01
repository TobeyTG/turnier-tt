import Breadcrumbs from "@/components/Breadcrumbs";
import { PageHeader } from "@/components/Page";
import FindPlayer from "@/components/FindPlayer";

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <>
      <PageHeader
        breadcrumbs={<Breadcrumbs tournamentId={slug} />}
        title="Meine Spiele"
        description="Such deinen Namen, dann siehst du deinen Tisch, deine nächsten Spiele und deine Ergebnisse."
      />
      <div className="max-w-md">
        <FindPlayer tournamentId={slug} />
      </div>
    </>
  );
}
