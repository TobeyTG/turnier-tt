import raw from "../../../../../../NEUIGKEITEN.md?raw";

export interface Release {
  version: string;
  date: string;
  sections: { title: string; items: string[] }[];
}

/** Every change, in English, for developers and server operators. */
export const fullChangelog = "https://github.com/TobeyTG/turnier-tt/blob/main/CHANGELOG.md";

/** Reads the German news (also used by apps/site): `## v1.2.3 - date`, `### Title`, `- text`. Other `## ` parts, such as the next version's, are left out. */
export function parseNews(text: string): Release[] {
  const releases: Release[] = [];
  let current: Release | undefined;
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith("## ")) {
      const release = /^## (v\d\S*) - (\S+)$/.exec(line);
      current = release ? { version: release[1], date: release[2], sections: [] } : undefined;
      if (current) releases.push(current);
    } else if (line.startsWith("### ")) current?.sections.push({ title: line.slice(4), items: [] });
    else if (line.startsWith("- ")) current?.sections.at(-1)?.items.push(line.slice(2));
  }
  return releases;
}

export const releases = parseNews(raw);
