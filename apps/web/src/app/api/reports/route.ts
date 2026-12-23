import { and, eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkClient, checkOwner, readBody } from "@/backend/access";
import { reportTable } from "@/db/schema";

const db = drizzle(process.env.DATABASE_URL!);

/** Confirmed results for the desktop app: `[{ match_id, result }]`, `match_id` as the app knows it. */
export async function GET(request: NextRequest) {
  const refused = checkClient(request);
  if (refused) return refused;
  const uuid = z.guid().safeParse(request.nextUrl.searchParams.get("tournament"));
  if (!uuid.success) return new NextResponse(null, { status: 400 });
  const tournament = uuid.data;
  const notOwner = await checkOwner(request, tournament, "owned");
  if (notOwner) return notOwner;
  const reports = await db
    .select({ match_id: reportTable.local_id, result: reportTable.result })
    .from(reportTable)
    .where(and(eq(reportTable.tournament_id, tournament), eq(reportTable.confirmed, true)));
  return NextResponse.json(reports);
}

/** The app took these over (or the desk already had a result): `{ tournament, match_ids }`. */
export async function DELETE(request: NextRequest) {
  const refused = checkClient(request);
  if (refused) return refused;
  const body = z
    .object({ tournament: z.guid(), match_ids: z.array(z.int32()).max(5000) })
    .safeParse(await readBody(request));
  if (!body.success) return new NextResponse(null, { status: 400 });
  const { tournament, match_ids } = body.data;
  const notOwner = await checkOwner(request, tournament, "owned");
  if (notOwner) return notOwner;
  if (match_ids.length) {
    await db
      .delete(reportTable)
      .where(and(eq(reportTable.tournament_id, tournament), inArray(reportTable.local_id, match_ids)));
  }
  return new NextResponse(null, { status: 204 });
}
