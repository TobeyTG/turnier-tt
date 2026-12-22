import { getCollection } from "astro:content";

/** Chapters in file order, with a URL slug without the number: 03-spielklassen → spielklassen. */
export async function chapters() {
  const all = await getCollection("handbuch");
  return all
    .toSorted((a, b) => a.id.localeCompare(b.id))
    .map((entry, i) => ({ entry, no: String(i + 1).padStart(2, "0"), slug: entry.id.replace(/^\d+-/, "") }));
}

export const pdf = "/Turnier-TT-Handbuch.pdf";
