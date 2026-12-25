import raw from "../../../../../../CHANGELOG.md?raw";

export interface Release {
  version: string;
  date: string;
  sections: { title: string; items: string[] }[];
}

const titles: Record<string, string> = {
  "Upgrade Notes": "Vor dem Update",
  "Breaking Changes": "Wichtige Änderungen",
  "New Features": "Neu",
  "Bug Fixes": "Fehlerbehebungen",
  Refactors: "Überarbeitet",
  "Performance Improvements": "Schneller",
  Documentation: "Dokumentation",
  Tests: "Tests",
};

/** Reads the release-workflow changelog (also used by apps/site): `## [v1.2.3] - date`, `### :emoji: Title`, `- [`hash`](url) - **scope**: text`. */
export function parseChangelog(text: string): Release[] {
  const releases: Release[] = [];
  for (const line of text.split("\n")) {
    const release = /^## \[(.+?)\](?: - (\S+))?/.exec(line);
    const section = /^### (?::\w+: )?(.+)/.exec(line);
    const current = releases.at(-1);
    if (release) releases.push({ version: release[1], date: release[2] ?? "", sections: [] });
    else if (section && current) current.sections.push({ title: titles[section[1]] ?? section[1], items: [] });
    else if (line.startsWith("- ") && current?.sections.length) {
      const item = line
        .slice(2)
        .replace(/^\[`\w+`\]\([^)]*\) - /, "")
        .replace(/^\*\*[^*]+\*\*: /, "");
      current.sections.at(-1)!.items.push(item.charAt(0).toUpperCase() + item.slice(1));
    }
  }
  return releases;
}

export const releases = parseChangelog(raw);
