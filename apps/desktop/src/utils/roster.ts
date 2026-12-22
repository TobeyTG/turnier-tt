import type { RosterPlayer_Deserialize } from "@/bindings";

/** click-TT and nuLiga downloads are often Windows-1252, newer ones UTF-8. */
export function decodeText(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^\uFEFF/, "");
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

function splitLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"' && quoted && line[i + 1] === '"') {
      cell += '"';
      i++;
    } else if (c === '"') quoted = !quoted;
    else if (c === delimiter && !quoted) {
      cells.push(cell.trim());
      cell = "";
    } else cell += c;
  }
  cells.push(cell.trim());
  return cells;
}

const columns = {
  first: ["vorname", "firstname"],
  last: ["nachname", "familienname", "lastname", "name"],
  club: ["verein", "vereinsname", "club"],
  year: ["geburtsjahr", "jahrgang", "geburtsdatum", "gebdatum", "birthyear"],
  ttr: ["qttr", "qttrwert", "ttr", "ttrwert"],
  gender: ["geschlecht", "gender"],
};

/**
 * Reads a player list by its header row, whatever the download: separated by `;`, `,` or tabs,
 * columns in any order. "Name" alone may hold "Last, First". Q-TTR wins over TTR.
 */
export function parseRoster(text: string): RosterPlayer_Deserialize[] {
  const lines = text.split(/\r?\n/).filter((line) => line.trim());
  if (lines.length === 0) return [];
  const delimiter = [";", "\t", ","].find((d) => lines[0].includes(d)) ?? ";";
  const header = splitLine(lines[0], delimiter).map((h) => h.toLowerCase().replace(/[^a-z]/g, ""));
  const at = (names: string[]) => {
    for (const name of names) {
      const index = header.indexOf(name);
      if (index !== -1) return index;
    }
    return -1;
  };
  const col = Object.fromEntries(Object.entries(columns).map(([key, names]) => [key, at(names)])) as Record<
    keyof typeof columns,
    number
  >;
  if (col.last === -1) throw new Error("Die Datei hat keine Spalte „Nachname“ oder „Name“");

  return lines.slice(1).flatMap((line) => {
    const cells = splitLine(line, delimiter);
    const get = (index: number) => (index === -1 ? "" : (cells[index] ?? ""));
    let last = get(col.last);
    let first = get(col.first);
    if (col.first === -1 && last.includes(",")) [last, first] = last.split(",").map((s) => s.trim());
    if (!last) return [];
    const year = /\d{4}/.exec(get(col.year))?.[0];
    const ttr = Number.parseInt(get(col.ttr), 10);
    const gender = get(col.gender).toLowerCase();
    return [
      {
        first_name: first,
        last_name: last,
        club: get(col.club) || null,
        birth_year: year ? Number(year) : null,
        ttr: Number.isNaN(ttr) ? null : ttr,
        gender: /^(m|männlich|herr)/.test(gender) ? "men" : /^(w|weiblich|dame|f)/.test(gender) ? "woman" : null,
      },
    ];
  });
}
