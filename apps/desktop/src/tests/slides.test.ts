import { describe, expect, it } from "vitest";
import { pageFor, rangeOf, slidesOf, type DivisionData } from "@/features/display/lib/slides";
import type { Content } from "@/features/display/lib/displays";
import type { Division, Group, MatchDetails } from "@/types/db";

const player = { id: 1 } as MatchDetails["player1"];

/** A single KO bracket; the final has the highest id. */
function bracket(players: number): MatchDetails[] {
  const matches: MatchDetails[] = [];
  let below: number[] = [];
  for (let count = players / 2, id = 1; count >= 1; count /= 2) {
    const round = Array.from({ length: count }, () => id++);
    for (const own of round)
      matches.push({
        match: { id: own, parent_match_id: null, place: 1, bracket: null },
        player1: player,
        player2: player,
      } as MatchDetails);
    below.forEach((child, index) => {
      matches.find((m) => m.match.id === child)!.match.parent_match_id = round[Math.floor(index / 2)];
    });
    below = round;
  }
  return matches;
}

const drawn = (data: Partial<DivisionData>): DivisionData => ({
  division: { id: 1, name: "Herren A", system: "groups_ko", phase: "ko" } as Division,
  groups: Array.from({ length: 6 }, (_, id) => ({ id, name: `${id}` }) as Group),
  matches: bracket(8),
  ko: bracket(8),
  entries: 24,
  ...data,
});

const fullHd = pageFor({ width: 1920, height: 1080 }, "normal");
const slides = (content: Content[], data: DivisionData, page = fullHd) =>
  slidesOf({ config: { content }, page, divisions: [data], tables: 20, waiting: 3, live: true });

describe("slidesOf", () => {
  it("shows the KO instead of the groups once it is drawn, unless only groups are wanted", () => {
    expect(slides(["groups", "ko"], drawn({})).map((s) => s.kind)).toEqual(["bracket"]);
    expect(new Set(slides(["groups"], drawn({})).map((s) => s.kind))).toEqual(new Set(["groups"]));
    expect(slides(["ko"], drawn({ ko: [] }))).toEqual([]);
  });

  it("keeps showing the groups while players are still being put into the bracket", () => {
    const ko = bracket(8);
    ko[0] = { ...ko[0], match: { ...ko[0].match, round: 1, done: false }, player2: null };
    expect(new Set(slides(["groups", "ko"], drawn({ ko })).map((s) => s.kind))).toEqual(new Set(["groups"]));
    expect(slides(["entries", "ko"], drawn({ ko, groups: [] }))[0].kind).toBe("entries");
    ko[0].match.done = true;
    expect(slides(["groups", "ko"], drawn({ ko })).map((s) => s.kind)).toEqual(["bracket"]);
  });

  it("cuts a big bracket into branches and the rounds where they meet, every match on some page", () => {
    const ko = bracket(64);
    const pages = slides(["ko"], drawn({ ko })).flatMap((s) => (s.kind === "bracket" && s.page ? [s.page] : []));
    expect(pages.map((p) => p.from)).toEqual([0, 0, 0, 0, 3]);
    expect(pages.map((p) => p.columns[0].length)).toEqual([8, 8, 8, 8, 4]);
    expect(new Set(pages.flatMap((p) => p.columns.flat().map((m) => m.match.id))).size).toBe(63);
  });

  it("puts every group and every table on exactly one page, fewer per page when the text is large", () => {
    const large = pageFor({ width: 1920, height: 1080 }, "large");
    for (const page of [fullHd, large, pageFor({ width: 1080, height: 1920 }, "normal")]) {
      const all = slides(["groups", "tables"], drawn({}), page);
      expect(all.flatMap((s) => (s.kind === "groups" ? s.groups.map((g) => g.id) : []))).toEqual([0, 1, 2, 3, 4, 5]);
      expect(all.flatMap((s) => (s.kind === "tables" ? s.tables : []))).toEqual(
        Array.from({ length: 20 }, (_, i) => i + 1),
      );
    }
    expect(slides(["groups"], drawn({}), large).length).toBeGreaterThan(slides(["groups"], drawn({})).length);
  });

  it("says which part of the bracket a page shows and where its matches come from", () => {
    const all = slides(["ko"], drawn({ ko: bracket(64) }));
    expect(all.map((s) => `${s.part?.number}/${s.part?.of} ${rangeOf(s, { entries: 0 })}`)).toEqual([
      ...[1, 2, 3, 4].map((n) => `${n}/5 Runde 1 bis Viertelfinale`),
      "5/5 Viertelfinale bis Finale",
    ]);
    const last = all[4];
    const origins = last.kind === "bracket" ? last.page!.columns[0].map((m) => last.origins!.get(m.match.id)) : [];
    expect(origins).toEqual([1, 2, 3, 4]);
    expect(slides(["ko"], drawn({}))[0].part).toBeUndefined();
  });

  it("cuts a bracket of 32 on an old 4:3 projector too", () => {
    const projector = pageFor({ width: 1024, height: 768 }, "normal");
    expect(slides(["ko"], drawn({ ko: bracket(32) }), projector).length).toBeGreaterThan(1);
  });

  it("gives the QR code a page only when nothing else is wanted", () => {
    expect(slides(["live"], drawn({})).map((s) => s.kind)).toEqual(["live"]);
    expect(slides(["ko", "live"], drawn({})).map((s) => s.kind)).toEqual(["bracket"]);
  });

  it("shows the next matches, under the groups and on their own page, only when they are wanted", () => {
    const open = drawn({ ko: [] });
    const nextIn = (content: Content[]) =>
      slides(content, open).map((s) => s.kind === "next" || (s.kind === "groups" && s.next));
    expect(nextIn(["groups"]).some(Boolean)).toBe(false);
    expect(nextIn(["groups", "next"]).every(Boolean)).toBe(true);
  });

  it("lists the entries only until the draw", () => {
    expect(slides(["entries"], drawn({}))).toEqual([]);
    const open = drawn({ groups: [], matches: [], ko: [] });
    expect(slides(["entries"], open).map((s) => s.kind)).toEqual(["entries"]);
    expect(slides(["groups", "ko"], open)).toEqual([]);
  });
});
