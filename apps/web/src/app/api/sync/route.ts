import { saveToDb } from "@/db/service";
import { NextRequest, NextResponse } from "next/server";
import { isSyncClient } from "@/auth";

export async function POST(request: NextRequest) {
  if (!isSyncClient(request.headers.get("authorization"))) return new NextResponse(null, { status: 401 });
  try {
    const data = await request.json();
    await saveToDb(data);
    return new NextResponse(null, {
      status: 200,
    });
  } catch (error) {
    return new NextResponse(JSON.stringify({ error: (error as Error).message }), {
      status: 500,
    });
  }
}
