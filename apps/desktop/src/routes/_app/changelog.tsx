import { createFileRoute } from "@tanstack/react-router";
import { ExternalLink } from "@/components/ExternalLink";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { ReleaseNews } from "@/features/changelog/components/ReleaseNews";
import { fullChangelog, releases } from "@/features/changelog/lib/changelog";
import { version } from "@/features/changelog/lib/version";
import { UpdateNotice } from "@/features/updates/components/UpdateNotice";
import { useUpdate } from "@/features/updates/hooks/useUpdate";

export const Route = createFileRoute("/_app/changelog")({
  staticData: { title: "Neuigkeiten" },
  component: ChangelogPage,
});

function ChangelogPage() {
  const { data: update } = useUpdate();
  return (
    <>
      <PageHeader title="Neuigkeiten" description={`Du nutzt Turnier-TT ${version}.`} />
      <div className="max-w-3xl space-y-10">
        {update && <UpdateNotice update={update} />}
        {releases.map((release) => (
          <ReleaseNews
            key={release.version}
            release={release}
            badge={release.version === version && <Badge variant="secondary">installiert</Badge>}
          />
        ))}
        <p className="text-sm text-muted-foreground">
          <ExternalLink href={fullChangelog}>Alle Änderungen auf GitHub</ExternalLink> (auf Englisch)
        </p>
      </div>
    </>
  );
}
