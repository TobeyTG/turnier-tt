const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Every word of the query appears somewhere in the text: "boll ma" finds "Timo Boll – Ma Long". Ignores case and umlauts. */
export function matchesSearch(text: string, query: string) {
  const haystack = normalize(text);
  return normalize(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word));
}
