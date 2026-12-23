import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkClient, checkOwner, countRows, isKnown, readBody } from "@/backend/access";
import { saveToDb } from "@/db/service";
import { syncSchema } from "@/types/client";

/** The app's connection test: would this tournament be taken? Changes nothing. */
export async function GET(request: NextRequest) {
  const refused = checkClient(request);
  if (refused) return refused;
  const uuid = z.guid().safeParse(request.nextUrl.searchParams.get("tournament"));
  if (!uuid.success) return NextResponse.json({ error: "Ungültige Anfrage." }, { status: 400 });
  return (await checkOwner(request, uuid.data, "test")) ?? NextResponse.json({ service: "turnier-tt-live" });
}

export async function POST(request: NextRequest) {
  const refused = checkClient(request);
  if (refused) return refused;
  const body = syncSchema.safeParse(await readBody(request));
  if (!body.success) {
    const error = z.prettifyError(body.error).slice(0, 500);
    console.warn("Refused a sync:", error);
    return NextResponse.json({ error }, { status: 400 });
  }
  try {
    const { uuid, events } = body.data;
    const notOwner = await checkOwner(request, uuid, "claim", events.length);
    if (notOwner) return notOwner;
    await saveToDb(body.data);
    await countRows(uuid, events.length);
    return new NextResponse(null, { status: 200 });
  } catch (error) {
    console.error(error);
    if (body.data.events.length && !(await isKnown(body.data.uuid)))
      return NextResponse.json({ error: "Dieses Turnier fehlt hier: bitte alles neu senden." }, { status: 410 });
    return NextResponse.json({ error: "Speichern fehlgeschlagen." }, { status: 500 });
  }
}
