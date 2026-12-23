import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkClient, checkOwner, readBody, releaseAddress } from "@/backend/access";
import { notifyClients } from "@/backend/live";
import { tournamentTable } from "@/db/schema";

const db = drizzle(process.env.DATABASE_URL!);

export async function POST(request: NextRequest) {
  const refused = checkClient(request);
  if (refused) return refused;
  const body = z.object({ id: z.guid() }).safeParse(await readBody(request));
  if (!body.success) return new NextResponse(null, { status: 400 });
  const notOwner = await checkOwner(request, body.data.id, "owned");
  if (notOwner) return notOwner;
  await db.delete(tournamentTable).where(eq(tournamentTable.uuid, body.data.id));
  await releaseAddress(body.data.id);
  notifyClients();
  return new NextResponse(null, { status: 200 });
}
