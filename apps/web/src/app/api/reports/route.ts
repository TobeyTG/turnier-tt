import { and, eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { NextRequest, NextResponse } from "next/server";
import { isSyncClient } from "@/auth";
import { reportTable } from "@/db/schema";

const db = drizzle(process.env.DATABASE_URL!);

/** Confirmed results for the desktop app: `[{ match_id, result }]`, `match_id` as the app knows it. */
export async function GET(request: NextRequest) {
  if (!isSyncClient(request.headers.get("authorization"))) return new NextResponse(null, { status: 401 });
  const tournament = request.nextUrl.searchParams.get("tournament") ?? "";
  const reports = await db
    .select({ match_id: reportTable.local_id, result: reportTable.result })
    .from(reportTable)
    .where(and(eq(reportTable.tournament_id, tournament), eq(reportTable.confirmed, true)));
  return NextResponse.json(reports);
}

/** The app took these over (or the desk already had a result): `{ tournament, match_ids }`. */
export async function DELETE(request: NextRequest) {
  if (!isSyncClient(request.headers.get("authorization"))) return new NextResponse(null, { status: 401 });
  const { tournament, match_ids } = (await request.json()) as { tournament: string; match_ids: number[] };
  if (match_ids.length) {
    await db
      .delete(reportTable)
      .where(and(eq(reportTable.tournament_id, tournament), inArray(reportTable.local_id, match_ids)));
  }
  return new NextResponse(null, { status: 204 });
}
