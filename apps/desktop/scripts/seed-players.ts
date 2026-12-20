import { Database } from "bun:sqlite";
import { homedir } from "node:os";
import { join } from "node:path";

const appDataDir = {
  linux: join(process.env.XDG_DATA_HOME ?? join(homedir(), ".local/share"), "turnier-tt"),
  darwin: join(homedir(), "Library/Application Support/turnier-tt"),
  win32: join(process.env.APPDATA ?? "", "turnier-tt"),
}[process.platform as "linux" | "darwin" | "win32"];

const dbPath = process.env.TT_DB ?? join(appDataDir, "db.sqlite");
const count = Number(process.argv[2] ?? 20);
const divisionArg = process.argv[3];

const MALE = [
  "Lukas",
  "Jonas",
  "Felix",
  "Max",
  "Paul",
  "Leon",
  "Tim",
  "Jan",
  "Niklas",
  "Moritz",
  "Finn",
  "David",
  "Tobias",
  "Simon",
  "Erik",
];
const FEMALE = [
  "Anna",
  "Lena",
  "Laura",
  "Mia",
  "Sophie",
  "Lea",
  "Hannah",
  "Julia",
  "Clara",
  "Emma",
  "Marie",
  "Nina",
  "Sarah",
  "Lisa",
  "Paula",
];
const LAST = [
  "Müller",
  "Schmidt",
  "Schneider",
  "Fischer",
  "Weber",
  "Meyer",
  "Wagner",
  "Becker",
  "Schulz",
  "Hoffmann",
  "Koch",
  "Richter",
  "Klein",
  "Wolf",
  "Neumann",
  "Schwarz",
  "Zimmermann",
  "Braun",
  "Krüger",
  "Hartmann",
];
const CLUBS = ["TTC Berlin-Mitte", "SV Blau-Weiß", "TSV Grünau", "TTV Neukölln", "SC Charlottenburg", "TuS Spandau"];

type Division = {
  id: number;
  name: string;
  gender: string | null;
  birth_year_from: number | null;
  birth_year_till: number | null;
  ttr_from: number | null;
  ttr_until: number | null;
};

const pick = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)];
const between = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));

if (!Number.isInteger(count) || count < 1) {
  console.error("Usage: bun run seed:players [count=20] [division id]");
  process.exit(1);
}

const db = new Database(dbPath);
const divisions = db
  .query("SELECT id, name, gender, birth_year_from, birth_year_till, ttr_from, ttr_until FROM division")
  .all() as Division[];

let division: Division | undefined;
if (divisionArg) {
  division = divisions.find((d) => d.id === Number(divisionArg));
  if (!division) {
    console.error(`No Spielklasse with id ${divisionArg}. Available:`);
    for (const d of divisions) console.error(`  ${d.id}  ${d.name}`);
    process.exit(1);
  }
}

const thisYear = new Date().getFullYear();
const yearFrom = Math.max(division?.birth_year_from ?? 1960, 1940);
const yearTill = Math.min(division?.birth_year_till ?? thisYear - 8, thisYear - 6);
const ttrFrom = division?.ttr_from ?? 800;
const ttrUntil = Math.min(division?.ttr_until ?? 2000, 2400);

const insertPlayer = db.query(
  "INSERT INTO player (first_name, last_name, club, birth_year, ttr, gender) VALUES (?, ?, ?, ?, ?, ?) RETURNING id",
);
const linkPlayer = db.query("INSERT INTO player_division (player_id, division_id, is_present) VALUES (?, ?, 1)");

db.transaction(() => {
  for (let i = 0; i < count; i++) {
    const gender =
      division?.gender === "men" || division?.gender === "woman" ? division.gender : pick(["men", "woman"]);
    const { id } = insertPlayer.get(
      pick(gender === "men" ? MALE : FEMALE),
      pick(LAST),
      pick(CLUBS),
      between(Math.min(yearFrom, yearTill), yearTill),
      between(ttrFrom, Math.max(ttrFrom, ttrUntil)),
      gender,
    ) as { id: number };
    if (division) linkPlayer.run(id, division.id);
  }
})();

console.log(`Added ${count} players${division ? ` to "${division.name}" (marked present)` : ""} in ${dbPath}`);
if (!division && divisions.length) {
  console.log("Add them to a Spielklasse directly next time with one of:");
  for (const d of divisions) console.log(`  bun run seed:players ${count} ${d.id}   # ${d.name}`);
}
