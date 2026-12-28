// Usage: bun scripts/update-manifest.ts <version> <folder with the release's files> > latest.json
// Writes what the app reads to find and check an update (docs/decisions/0013-updates.md). Fails if a system is
// missing, or signed for another version or with a key the installed apps do not know: they would stay on their old one.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { $ } from "bun";

const [version, folder] = process.argv.slice(2);
if (!version || !folder) throw new Error("usage: bun scripts/update-manifest.ts <version> <folder>");

/** Tauri's name for each system and kind of installer. The short ones are for an app that does not know its kind. */
const packages = {
  "windows-x86_64-nsis": "_x64-setup.exe",
  "windows-x86_64-msi": "_x64_en-US.msi",
  "windows-x86_64": "_x64-setup.exe",
  "darwin-aarch64-app": "_aarch64.app.tar.gz",
  "darwin-aarch64": "_aarch64.app.tar.gz",
  "darwin-x86_64-app": "_x64.app.tar.gz",
  "darwin-x86_64": "_x64.app.tar.gz",
  "linux-x86_64-deb": "_amd64.deb",
  "linux-x86_64-rpm": ".x86_64.rpm",
  "linux-x86_64-appimage": "_amd64.AppImage",
  "linux-x86_64": "_amd64.AppImage",
};

type Config = { plugins: { updater?: { pubkey: string } } };
const configFile = "apps/desktop/src-tauri/tauri.conf.json";
const keyIn = (config: string) => (JSON.parse(config) as Config).plugins.updater?.pubkey;
/** Which key made a signature or public key: both are base64 of two lines, the second with the key's number in it. */
const keyNumber = (minisign: string) =>
  Buffer.from(Buffer.from(minisign, "base64").toString().split("\n")[1], "base64").toString("hex", 2, 10);

// Installed apps check with the key of their own version, which is another one just after a change of keys. Not the last
// tag: its release may have failed, and then nobody has that version.
const previous = (await $`gh api repos/TobeyTG/turnier-tt/releases/latest --jq .tag_name`.text()).trim();
// Running an old release again would offer everyone the older version, or damage the one that is out.
if (Bun.semver.order(version, previous.replace(/^v/, "")) <= 0)
  throw new Error(`v${version} is not newer than ${previous}, which is already published`);
const installedKey =
  keyIn(await $`git show ${previous}:${configFile}`.text()) ?? keyIn(readFileSync(configFile, "utf8"));
if (!installedKey) throw new Error(`${configFile} has no public key for updates`);

const files = readdirSync(folder);
const platforms = Object.fromEntries(
  Object.entries(packages).map(([platform, ending]) => {
    const found = files.filter((file) => file.endsWith(ending));
    if (found.length !== 1) throw new Error(`${platform}: expected one file "*${ending}", found ${found.length}`);
    const [name] = found;
    const signature = readFileSync(join(folder, `${name}.sig`), "utf8").trim();
    const signedFor = /\tversion:(\S+)/.exec(Buffer.from(signature, "base64").toString())?.[1];
    if (signedFor !== version) throw new Error(`${name} is signed for ${signedFor ?? "no version"}, not ${version}`);
    if (keyNumber(signature) !== keyNumber(installedKey))
      throw new Error(`${name} is signed with another key than ${previous} knows`);
    const url = `https://github.com/TobeyTG/turnier-tt/releases/download/v${version}/${name}`;
    return [platform, { url, signature }];
  }),
);

const news = readFileSync("NEUIGKEITEN.md", "utf8").replaceAll("\r\n", "\n");
const notes = news
  .split(/^(?=## )/m)
  .find((part) => part.startsWith(`## v${version} - `))
  ?.trim();
if (!notes) throw new Error(`NEUIGKEITEN.md has no section for v${version}: tag with scripts/release.sh`);

console.log(JSON.stringify({ version, notes, pub_date: new Date().toISOString(), platforms }, null, 2));
