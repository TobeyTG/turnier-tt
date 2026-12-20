import { commands, PlayerImport_Deserialize } from "@/bindings";
import { readTextFile } from "@tauri-apps/plugin-fs";

export function parsePlayersCSV(data: string): PlayerImport_Deserialize[] {
  return data
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .map((line) => {
      const [last_name, first_name, club, division, birth_year, ttr, gender] = line.split(";").map((c) => c.trim());
      return {
        player: {
          first_name,
          last_name,
          club: club || null,
          birth_year: Number(birth_year),
          ttr: Number(ttr),
          gender: gender === "M" ? "men" : "woman",
        },
        division,
      };
    });
}

export async function importPlayersCSV(file: string): Promise<number> {
  return commands.importPlayers(parsePlayersCSV(await readTextFile(file)));
}
