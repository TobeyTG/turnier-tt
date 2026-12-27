import { createFileRoute } from "@tanstack/react-router";
import { ExternalLink } from "@/components/ExternalLink";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { fullChangelog, releases } from "@/features/changelog/lib/changelog";
import { version } from "@/features/changelog/lib/version";

export const Route = createFileRoute("/_app/changelog")({
  staticData: { title: "Neuigkeiten" },
  component: ChangelogPage,
});

const day = new Intl.DateTimeFormat("de-DE", { dateStyle: "long" });

function ChangelogPage() {
  return (
    <>
      <PageHeader title="Neuigkeiten" description={`Du nutzt Turnier-TT ${version}.`} />
      <div className="max-w-3xl space-y-10">
        {releases.map((release) => (
          <section key={release.version} aria-labelledby={release.version}>
            <div className="flex items-baseline gap-3 border-b pb-2">
              <h2 id={release.version} className="font-heading text-lg font-semibold">
                {release.version}
              </h2>
              {release.date && (
                <span className="text-sm text-muted-foreground">{day.format(new Date(release.date))}</span>
              )}
              {release.version === version && <Badge variant="secondary">installiert</Badge>}
            </div>
            {release.sections.map((section) => (
              <div key={section.title} className="mt-4">
                <h3 className="text-sm font-medium text-muted-foreground">{section.title}</h3>
                <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm">
                  {section.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ))}
        <p className="text-sm text-muted-foreground">
          <ExternalLink href={fullChangelog}>Alle Änderungen auf GitHub</ExternalLink> (auf Englisch)
        </p>
      </div>
    </>
  );
}
