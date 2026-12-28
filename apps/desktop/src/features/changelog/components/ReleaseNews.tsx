import type { ReactNode } from "react";
import type { Release } from "../lib/changelog";

const day = new Intl.DateTimeFormat("de-DE", { dateStyle: "long" });

interface ReleaseNewsProps {
  release: Release;
  badge?: ReactNode;
  children?: ReactNode;
}

export function ReleaseNews({ release, badge, children }: ReleaseNewsProps) {
  return (
    <section aria-labelledby={release.version}>
      <div className="flex items-baseline gap-3 border-b pb-2">
        <h2 id={release.version} className="font-heading text-lg font-semibold">
          {release.version}
        </h2>
        {release.date && <span className="text-sm text-muted-foreground">{day.format(new Date(release.date))}</span>}
        {badge}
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
      {children}
    </section>
  );
}
