import { chapters } from "../../handbuch";

export interface Section {
  chapter: string;
  heading: string;
  url: string;
  text: string;
}

const entities: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " " };

const plain = (html: string) =>
  html
    .replace(/<span class="pin".*?<\/span>/g, "")
    .replace(/<\/(p|li|td|th|h\d|figcaption|pre)>/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&(\w+);/g, (all, name) => entities[name] ?? all)
    .replace(/\s+/g, " ")
    .trim();

/** The handbook cut at its headings, for HandbookSearch.astro. */
export async function GET() {
  const sections: Section[] = (await chapters()).flatMap(({ entry, slug }) => {
    const chapter = entry.data.title;
    // The line break keeps the intro apart where a chapter starts with a heading.
    const [intro, ...rest] = `\n${entry.rendered!.html}`.split(/(?=<h[23] id=")/);
    return [
      {
        chapter,
        heading: chapter,
        url: `/handbuch/${slug}/`,
        text: `${entry.data.lead} ${entry.data.summary}. ${plain(intro)}`.trim(),
      },
      ...rest.map((html) => {
        const [heading, id] = html.match(/^<h[23] id="([^"]+)".*?<\/h[23]>/s)!;
        return {
          chapter,
          heading: plain(heading),
          url: `/handbuch/${slug}/#${id}`,
          text: plain(html.slice(heading.length)),
        };
      }),
    ];
  });
  return Response.json(sections);
}
