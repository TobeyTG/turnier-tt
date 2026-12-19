import { commands, Tournament_Deserialize } from "@/bindings";
import { Tournament } from "@/types/db";

export async function createOrUpdateTournament(tournament: Tournament_Deserialize): Promise<void> {
  await commands.createOrUpdateTournament(tournament);
}

export async function getTournament(): Promise<Tournament> {
  return commands.getTournament();
}
