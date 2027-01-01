// Usage: bun scripts/news.ts <version>
// Turns "Nächste Version" in NEUIGKEITEN.md, the German text for clubs, into the section for <version>
// and leaves an empty one for the version after it. Fails without changing anything if there is no text or it has Markdown.
const version = process.argv[2];
if (!version) throw new Error("usage: bun scripts/news.ts <version>");

const file = Bun.file("NEUIGKEITEN.md");
const news = (await file.text()).replaceAll("\r\n", "\n");
const heading = "## Nächste Version";
const text = news.split(`${heading}\n`)[1]?.split("\n## ")[0] ?? "";
if (!/^- \S/m.test(text)) {
  console.error(`NEUIGKEITEN.md has no text for v${version}: write 3 to 5 German sentences under "${heading}"`);
  process.exit(1);
}
const markdown = text.match(/^- .*[`*[\]].*$/m);
if (markdown) {
  console.error(`The app shows the news as plain text, remove the Markdown from: ${markdown[0]}`);
  process.exit(1);
}

const date = new Date().toISOString().slice(0, 10);
await Bun.write(file, news.replace(`${heading}\n`, `${heading}\n\n## v${version} - ${date}\n`));
