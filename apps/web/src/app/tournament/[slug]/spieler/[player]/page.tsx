import { pushKey } from "@/backend/push";
import MyMatches from "@/components/MyMatches";

export default async function Page({ params }: { params: Promise<{ slug: string; player: string }> }) {
  const { slug, player } = await params;
  return (
    <div className="mx-auto max-w-md">
      <MyMatches tournamentId={slug} playerId={decodeURIComponent(player)} pushKey={pushKey} />
    </div>
  );
}
