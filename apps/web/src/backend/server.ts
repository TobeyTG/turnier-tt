"use server";
import "dotenv/config";
import { drizzle } from "drizzle-orm/node-postgres";
import { divisionTable, tournamentTable } from "@/db/schema";
import { eq } from "drizzle-orm";

const db = drizzle(process.env.DATABASE_URL!);

export async function fetchDivisions(tournament_id: string) {
  const divisions = await db.select().from(divisionTable).where(eq(divisionTable.tournament_id, tournament_id));
  return divisions;
}
export async function fetchTournaments() {
  const tournaments = await db.select().from(tournamentTable);
  return tournaments;
}
