// Usage: bun scripts/changelog.ts <version>
// Prepends the release section for <version> to CHANGELOG.md, from the Conventional Commits since
// the last tag, and moves docs/next-release.md (upgrade notes written by hand) into it.
import { $ } from "bun";

const version = process.argv[2];
if (!version) throw new Error("usage: bun scripts/changelog.ts <version>");

const repo = "https://github.com/TobeyTG/turnier-tt";
const sections: [type: string, title: string][] = [
  ["feat", ":sparkles: New Features"],
  ["fix", ":bug: Bug Fixes"],
  ["perf", ":zap: Performance Improvements"],
  ["refactor", ":recycle: Refactors"],
  ["docs", ":memo: Documentation"],
];

const previous = (await $`git describe --tags --abbrev=0`.nothrow().quiet().text()).trim();
const range = previous ? `${previous}..HEAD` : "HEAD";
const log = await $`git log ${range} --no-merges --format=%H%x1f%s%x1f%b%x1e`.text();

type Entry = { hash: string; type: string; scope?: string; subject: string; breaking?: string };
const entries: Entry[] = log
  .split("\x1e")
  .map((record) => record.trim())
  .filter(Boolean)
  .flatMap((record) => {
    const [hash, header, body = ""] = record.split("\x1f");
    const match = /^(\w+)(?:\(([^)]+)\))?(!)?: (.+)$/.exec(header);
    if (!match) return [];
    const [, type, scope, bang, subject] = match;
    const note = /BREAKING CHANGE: ([\s\S]+)/.exec(body)?.[1].replace(/\s+/g, " ").trim();
    return [{ hash, type, scope, subject, breaking: note ?? (bang ? subject : undefined) }];
  });

const line = (e: Entry, text = e.subject) =>
  `- [\`${e.hash.slice(0, 7)}\`](${repo}/commit/${e.hash}) - ${e.scope ? `**${e.scope}**: ` : ""}${text}`;

const notesFile = Bun.file("docs/next-release.md");
const notes = (await notesFile.exists())
  ? (await notesFile.text())
      .split("\n")
      .filter((l) => l.startsWith("- "))
      .join("\n")
  : "";

const date = new Date().toISOString().slice(0, 10);
let section = `## [v${version}] - ${date}\n`;
if (notes) section += `\n### :rocket: Upgrade Notes\n\n${notes}\n`;
const breaking = entries.filter((e) => e.breaking);
if (breaking.length)
  section += `\n### :boom: Breaking Changes\n\n${breaking.map((e) => line(e, e.breaking)).join("\n")}\n`;
for (const [type, title] of sections) {
  const items = entries.filter((e) => e.type === type);
  if (items.length) section += `\n### ${title}\n\n${items.map((e) => line(e)).join("\n")}\n`;
}

const changelog = await Bun.file("CHANGELOG.md").text();
const at = changelog.indexOf("\n## [");
await Bun.write(
  "CHANGELOG.md",
  at === -1
    ? `${changelog.trimEnd()}\n\n${section}`
    : `${changelog.slice(0, at + 1)}${section}\n${changelog.slice(at + 1)}`,
);
if (notes) await Bun.write(notesFile, `${(await notesFile.text()).replace(/^- .*\n?/gm, "").trimEnd()}\n`);
console.log(`CHANGELOG.md: v${version} with ${entries.length} commits since ${previous || "the start"}`);
