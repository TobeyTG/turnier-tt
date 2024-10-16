import { Tournament } from "@/types/db";
import { invokeWithErrorHandling } from "./invoke";

export async function createOrUpdateTournament(tournament: Tournament): Promise<void> {
  return await invokeWithErrorHandling<void>("create_or_update_tournament", {
    tournament: tournament,
  });
}

export async function getTournament(): Promise<Tournament> {
  return await invokeWithErrorHandling<Tournament>("get_tournament");
}
