import { drizzle } from "drizzle-orm/node-postgres";
import {
  divisionTable,
  groupPlayerTable,
  groupTable,
  matchSetTable,
  matchTable,
  playerDivisionTable,
  playerTable,
  tournamentOwnerTable,
  tournamentTable,
} from "@/db/schema";
const db = drizzle(process.env.DATABASE_URL!);

export async function deleteAllData() {
  await db.delete(matchSetTable);
  await db.delete(groupPlayerTable);
  await db.delete(matchTable);
  await db.delete(groupTable);
  await db.delete(playerDivisionTable);
  await db.delete(playerTable);
  await db.delete(divisionTable);
  await db.delete(tournamentTable);
  await db.delete(tournamentOwnerTable);
}
