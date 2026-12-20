import { NextResponse, type NextRequest } from "next/server";

const unauthorized = () =>
  new Response("Unauthorized", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="Turnier-TT Admin"' } });

/** Basic auth for /admin. Without INTERN_AUTH_USER and INTERN_AUTH_PASS set, nobody gets in. */
export function proxy(req: NextRequest) {
  const user = process.env.INTERN_AUTH_USER;
  const pass = process.env.INTERN_AUTH_PASS;
  const header = req.headers.get("authorization");
  if (!user || !pass || !header?.startsWith("Basic ")) return unauthorized();
  const [name, password] = atob(header.slice(6)).split(":");
  return name === user && password === pass ? NextResponse.next() : unauthorized();
}

export const config = {
  matcher: "/admin",
};
