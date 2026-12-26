import { roundLabel } from "@/features/matches/lib/status";
import { groupLetter } from "@/utils/format";
import { isBeingSet } from "@/features/ko/lib/beingSet";
import { bracketColumns, bracketPages, bracketRoots, type BracketPage } from "@/features/ko/lib/columns";
import type { Division, Group, MatchDetails } from "@/types/db";
import type { DisplayConfig } from "./displays";

/** Layout width of a 16:9 page, less on narrower screens; the display scales it to the screen, so fewer pixels mean bigger text. */
const pageWidths = { small: 2200, normal: 1760, large: 1280 } as const;

/** What title, padding and progress bar take from the height of a page. */
const CHROME = 215;
/** A page may come out this much too tall; it is then shrunk to fit. */
const TOLERANCE = 1.18;

export type Page = { width: number; height: number };

export function pageFor(screen: Page, size: DisplayConfig["size"]): Page {
  const narrow = screen.width / screen.height / (16 / 9);
  const width = pageWidths[size] * Math.min(1, Math.max(0.6, narrow));
  return { width, height: (width * screen.height) / screen.width };
}

const columnsOf = (page: Page, width: number) => Math.max(1, Math.floor(page.width / width));
const rowsOf = (height: number, row: number) => Math.max(1, Math.floor((height * TOLERANCE) / row));

export type DivisionData = {
  division: Division;
  groups: Group[];
  matches: MatchDetails[];
  ko: MatchDetails[];
  entries: number;
};

type SlideBody =
  | { kind: "groups"; division: Division; groups: Group[]; columns: number; next: boolean }
  | {
      kind: "bracket";
      division: Division;
      page?: BracketPage;
      rounds: number;
      placements: MatchDetails[];
      origins?: Map<number, number>;
    }
  | { kind: "cup"; division: Division; from: number; count: number }
  | { kind: "entries"; division: Division; from: number; columns: number; rows: number }
  | { kind: "tables"; tables: number[]; columns: number }
  | { kind: "live" }
  | { kind: "next"; count: number; columns: number; rows: number };

/** `part` is set when a class or the tables need several pages. */
export type Slide = SlideBody & { part?: { number: number; of: number } };

const numbered = (slides: SlideBody[]): Slide[] =>
  slides.length < 2 ? slides : slides.map((s, index) => ({ ...s, part: { number: index + 1, of: slides.length } }));

const range = (word: string, from: number | string, to: number | string) =>
  from === to ? `${word} ${from}` : `${word} ${from} bis ${to}`;

/** What a page shows of its class, e.g. `Achtelfinale bis Finale`. */
export function rangeOf(slide: Slide, total: { entries: number }): string {
  switch (slide.kind) {
    case "groups":
      return range("Gruppe", groupLetter(slide.groups[0].name), groupLetter(slide.groups.at(-1)!.name));
    case "bracket": {
      if (!slide.page) return "Platzierungsspiele";
      const { from, columns } = slide.page;
      const [first, last] = [from + 1, from + columns.length].map((round) => roundLabel(round, slide.rounds));
      return first === last ? first : `${first} bis ${last}`;
    }
    case "cup":
      return range("Platz", slide.from + 1, Math.min(slide.from + slide.count, total.entries));
    case "entries":
      return range("Meldung", slide.from + 1, Math.min(slide.from + slide.columns * slide.rows, total.entries));
    case "tables":
      return range("Tisch", slide.tables[0], slide.tables[slide.tables.length - 1]);
    case "next":
    case "live":
      return "";
  }
}

const starts = (total: number, perPage: number) =>
  Array.from({ length: Math.ceil(total / perPage) }, (_, index) => index * perPage);

interface SlideInput {
  config: Pick<DisplayConfig, "content">;
  page: Page;
  divisions: DivisionData[];
  tables: number;
  waiting: number;
  /** Turnier-TT Live is on. */
  live: boolean;
}

export function slidesOf({ config, page, divisions, tables, waiting, live }: SlideInput): Slide[] {
  const shows = (content: DisplayConfig["content"][number]) => config.content.includes(content);
  const height = page.height - CHROME;

  const pagesOf = ({ division, groups, matches, ko: bracket, entries }: DivisionData): SlideBody[] => {
    // Nobody should see a bracket before every player has their place in it.
    const ko = isBeingSet(bracket) ? [] : bracket;
    if (groups.length === 0 && (matches.length === 0 || ko !== bracket)) {
      if (!shows("entries")) return [];
      const columns = columnsOf(page, 520);
      const rows = rowsOf(height - 60, 36);
      return starts(entries, columns * rows).map((from) => ({ kind: "entries", division, from, columns, rows }));
    }
    if (division.system === "cup") {
      const count = rowsOf(height - 90, 58);
      return shows("groups") ? starts(entries, count).map((from) => ({ kind: "cup", division, from, count })) : [];
    }
    if (shows("ko") && ko.length > 0) return bracketSlides(division, ko, rowsOf(height - 32, 78));
    if (!shows("groups")) return [];
    const next = shows("next");
    const groupHeight = 110 + 64 * Math.ceil(entries / Math.max(1, groups.length));
    const columns = Math.min(columnsOf(page, 600), groups.length);
    const perPage = columns * rowsOf(height - (next ? 140 : 0), groupHeight);
    return starts(groups.length, perPage).map((from) => ({
      kind: "groups",
      division,
      groups: groups.slice(from, from + perPage),
      columns,
      next,
    }));
  };
  const slides = divisions.flatMap((data) => numbered(pagesOf(data)));

  if (shows("tables")) {
    const most = columnsOf(page, 400);
    const perPage = most * rowsOf(height, 150);
    // Few tables stand in fewer columns, so they fill the page from top to bottom.
    const columns = tables > perPage ? most : Math.min(most, Math.ceil(tables / Math.floor(height / 150)));
    const pages = starts(tables, perPage).map((from): SlideBody => {
      const count = Math.min(perPage, tables - from);
      return { kind: "tables", tables: Array.from({ length: count }, (_, i) => from + i + 1), columns };
    });
    slides.push(...numbered(pages));
  }
  if (shows("next") && waiting > 0) {
    const columns = columnsOf(page, 800);
    const rows = rowsOf(height, 76);
    slides.push({ kind: "next", count: columns * rows, columns, rows });
  }
  // Next to other pages the code stands in their corner; alone it gets the whole screen.
  if (live && config.content.length === 1 && shows("live")) slides.push({ kind: "live" });
  return slides;
}

function bracketSlides(division: Division, ko: MatchDetails[], perPage: number): SlideBody[] {
  // ponytail: a double KO stays on one page and shrinks; cut it up like the others if 32 players get too small.
  if (ko.some((m) => m.match.bracket)) return [{ kind: "bracket", division, rounds: 0, placements: [] }];
  const { main, placementFinals } = bracketRoots(ko);
  const columns = bracketColumns(ko, main);
  const pages = bracketPages(columns, perPage);
  const slide = { kind: "bracket", division, rounds: columns.length } as const;
  // Which part a match of a later page comes from: the one it is the last match of.
  const origins = new Map(pages.map((page, index) => [page.columns.at(-1)![0].match.id, index + 1]));
  // The match for third place fits below the final, whole placement brackets don't.
  const together = placementFinals.length === 1;
  return [
    ...pages.map((page, index) => ({
      ...slide,
      page,
      origins: page.from > 0 ? origins : undefined,
      placements: together && index === pages.length - 1 ? placementFinals : [],
    })),
    ...(placementFinals.length > 1 ? [{ ...slide, placements: placementFinals }] : []),
  ];
}
