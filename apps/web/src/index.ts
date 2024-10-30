import { drizzle } from "drizzle-orm/node-postgres";
import { divisionTable, playerDivisionTable, playerTable, tournamentTable } from "./db/schema";

async function main() {
  const db = drizzle(process.env.DATABASE_URL!);

  await db.delete(playerTable);
  await db.delete(divisionTable);
  await db.delete(tournamentTable);
  await db.delete(playerDivisionTable);
}

main();
