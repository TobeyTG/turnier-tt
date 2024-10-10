import { createPlayer } from "@/backend/player";
import { Player } from "@/types/db";
import { readTextFile } from "@tauri-apps/plugin-fs";

export async function importPlayersCSV(file: string | string[] | null): Promise<void> {
  if (file && typeof file === "string") {
    try {
      const data = await readTextFile(file);
      const lines = data.split("\n");
      lines.pop();
      const players = lines.map((line) => {
        const [last_name, first_name, club, division, birth_year, ttr, gender] = line.split(";");
        return {
          first_name,
          last_name,
          club,
          birth_year: Number(birth_year),
          ttr: Number(ttr),
          gender: gender.trim() == "M" ? "men" : "woman",
          divisionName: division.trim(),
        } as Player;
      });
      await Promise.all(players.map((player) => createPlayer(player)));
    } catch (error) {
      console.error("Error reading file:", error);
    }
  } else {
    console.log("No file selected");
  }
}
