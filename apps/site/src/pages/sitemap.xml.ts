import type { APIRoute } from "astro";
import { chapters } from "../handbuch";

const files = Object.keys(import.meta.glob("./**/*.{astro,md}"));

export const GET: APIRoute = async ({ site }) => {
  const paths = files
    // The print version is noindex, and the chapters' route is filled in below.
    .filter((file) => !file.includes("[") && !file.endsWith("/drucken.astro"))
    .map((file) =>
      file
        .replace(/^\./, "")
        .replace(/(index)?\.(astro|md)$/, "")
        .replace(/([^/])$/, "$1/"),
    );
  const slugs = (await chapters()).map((c) => `/handbuch/${c.slug}/`);
  const urls = [...paths, ...slugs].map((path) => `<url><loc>${new URL(path, site).href}</loc></url>`);
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`,
    { headers: { "Content-Type": "application/xml" } },
  );
};
