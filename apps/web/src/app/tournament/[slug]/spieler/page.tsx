import { PageHeader } from "@/components/Page";
import FindPlayer from "@/components/FindPlayer";

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <div className="mx-auto max-w-md">
      <PageHeader
        title="Meine Spiele"
        description="Such dich, dann siehst du deinen Tisch, deine nächsten Spiele und Ergebnisse."
      />
      <FindPlayer tournamentId={slug} />
    </div>
  );
}
