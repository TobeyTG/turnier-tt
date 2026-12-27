import { describe, expect, it } from "vitest";
import { parseNews, releases } from "@/features/changelog/lib/changelog";

describe("parseNews", () => {
  it("reads versions, headings and items, and leaves out the next version", () => {
    const text = [
      "# Neuigkeiten",
      "Einleitung",
      "## Nächste Version",
      "### Neu",
      "- Noch nicht erschienen",
      "## v0.1.1 - 2026-12-23",
      "### Vor dem Update",
      "- Sicherung speichern",
      "### Neu",
      "- Dunkler Modus",
      "- Startnummern",
      "## v0.1.0 - 2026-12-22",
      "### Neu",
      "- Alles",
    ];
    const expected = [
      {
        version: "v0.1.1",
        date: "2026-12-23",
        sections: [
          { title: "Vor dem Update", items: ["Sicherung speichern"] },
          { title: "Neu", items: ["Dunkler Modus", "Startnummern"] },
        ],
      },
      { version: "v0.1.0", date: "2026-12-22", sections: [{ title: "Neu", items: ["Alles"] }] },
    ];
    expect(parseNews(text.join("\n"))).toEqual(expected);
    expect(parseNews(text.join("\r\n"))).toEqual(expected);
  });

  it("reads the real NEUIGKEITEN.md, as plain text without Markdown", () => {
    expect(releases.at(-1)?.version).toBe("v0.1.0");
    for (const { date, sections } of releases) {
      expect(new Date(date).getTime()).not.toBeNaN();
      expect(sections.length).toBeGreaterThan(0);
      for (const { items } of sections) {
        expect(items.length).toBeGreaterThan(0);
        expect(items.join()).not.toMatch(/[`*[\]]/);
      }
    }
  });
});
