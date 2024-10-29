import { Division, SyncType, Tournament } from "@/types/sync";
import { drizzle } from "drizzle-orm/node-postgres";
import { divisionTable, tournamentTable } from "./schema";

const db = drizzle(process.env.DATABASE_URL!);

export async function saveToDb(data: SyncType) {
  console.log("Data received:", data);
  try {
    console.log("Event method:", data.event.method);
    switch (data.event.method) {
      case "INSERT":
        switch (data.event.destination_table) {
          case "division":
            const division = data.event.data as Division;
            const tournament_id = data.tournament.uuid;
            console.log(division);
            await db.insert(divisionTable).values({
              ...division,
              tournament_id,
            });
            break;
          case "tournament":
            console.log("Inserting tournament data");
            const tournament = data.event.data as Tournament;
            await db.insert(tournamentTable).values({
              ...tournament,
            });
        }
        break;

      case "UPDATE":
        switch (data.event.destination_table) {
          case "division":
            const division = data.event.data as Division;
            await db.update(divisionTable).set({
              ...division,
            });
            break;
          case "tournament":
            console.log("Updating tournament data");
            const tournament = data.event.data as Tournament;
            await db.update(tournamentTable).set({
              ...tournament,
            });
        }
        break;
      case "delete":
        console.log("Deleting division data");
        break;
      default:
        throw new Error("Invalid sync type");
        break;
    }
  } catch (error) {
    console.error("Error saving to database:", error);
    throw new Error("Failed to save to database");
  } finally {
    console.log("Data saved to database");
    await fetch(`${process.env.WEBSOCKET_REST_URL}/refetch` || "", {
      method: "GET",
    });
  }
}
