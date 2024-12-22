import { Tournament } from "@/types/db";
import { invokeWithErrorHandling } from "./invoke";
import { invoke } from "@tauri-apps/api/core";

export async function createOrUpdateTournament(tournament: Tournament): Promise<void> {
  return await invokeWithErrorHandling<void>("create_or_update_tournament", {
    tournament: tournament,
  });
}

export async function getTournament(): Promise<Tournament> {
  try {
    const tournament = await invoke<Tournament>("get_tournament");
    return tournament;
  } catch {
    return {
      name: "",
      place: "",
      print_on_shout: false,
      printer: "",
      sync_data: false,
      table_number: 10,
    };
  }
}
