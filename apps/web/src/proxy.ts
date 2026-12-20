import { NextResponse, type NextRequest } from "next/server";
import { isAdmin } from "@/auth";

export function proxy(req: NextRequest) {
  return isAdmin(req.headers.get("authorization"))
    ? NextResponse.next()
    : new Response("Unauthorized", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="Turnier-TT Admin"' } });
}

export const config = {
  matcher: "/admin",
};
