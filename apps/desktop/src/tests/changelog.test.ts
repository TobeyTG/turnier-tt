import { describe, expect, it } from "vitest";
import { parseChangelog, releases } from "@/features/changelog/lib/changelog";

describe("parseChangelog", () => {
  it("reads releases, German section titles and plain item text", () => {
    const text = [
      "# Changelog",
      "Intro text with - a dash",
      "## [v0.0.6] - 2024-12-23",
      "### :sparkles: New Features",
      "- [`5e3f5c1`](https://github.com/x/commit/5e3f5c1) - **desktop**: adjustable number of tables",
      "### :bug: Bug Fixes",
      "- fix an overflow",
      "## [v0.0.5] - 2024-12-05",
      "### Something Else",
      "- [`b431eeb`](https://x) - edit divisions",
    ].join("\n");
    expect(parseChangelog(text)).toEqual([
      {
        version: "v0.0.6",
        date: "2024-12-23",
        sections: [
          { title: "Neu", items: ["Adjustable number of tables"] },
          { title: "Fehlerbehebungen", items: ["Fix an overflow"] },
        ],
      },
      { version: "v0.0.5", date: "2024-12-05", sections: [{ title: "Something Else", items: ["Edit divisions"] }] },
    ]);
  });

  it("parses the real CHANGELOG.md", () => {
    expect(releases.length).toBeGreaterThan(0);
    expect(releases.every((r) => /^v\d/.test(r.version) && r.sections.every((s) => s.items.length > 0))).toBe(true);
  });
});
