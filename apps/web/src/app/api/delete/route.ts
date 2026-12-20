import { tournamentTable } from "@/db/schema";
import { notifyClients } from "@/db/service";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { NextRequest, NextResponse } from "next/server";
import { isSyncClient } from "@/auth";

const db = drizzle(process.env.DATABASE_URL!);

export async function POST(request: NextRequest) {
  if (!isSyncClient(request.headers.get("authorization"))) return new NextResponse(null, { status: 401 });
  try {
    const data = await request.json();
    await db.delete(tournamentTable).where(eq(tournamentTable.uuid, data.id));

    return new NextResponse(null, {
      status: 200,
    });
  } catch (error) {
    console.error(error);
    return new NextResponse(JSON.stringify({ error: (error as Error).message }), {
      status: 500,
    });
  } finally {
    await notifyClients();
  }
}
