import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

/** One Markdown file per chapter; the file name's number sets the order. */
const handbuch = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/handbuch" }),
  schema: z.object({
    title: z.string(),
    /** The title in search results, where nobody sees that it is a chapter of a table tennis manual. */
    searchTitle: z.string(),
    summary: z.string(),
    lead: z.string(),
  }),
});

export const collections = { handbuch };
