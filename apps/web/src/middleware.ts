import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(req: NextRequest) {
  const username = process.env.INTERN_AUTH_USER || "admin";
  const password = process.env.INTERN_AUTH_PASS || "password";

  const authHeader = req.headers.get("authorization");
  if (!authHeader) {
    return new Response("Unauthorized", {
      status: 401,
      headers: {
        "WWW-Authenticate": 'Basic realm="Secure Area"',
      },
    });
  }

  const base64Credentials = authHeader.split(" ")[1];
  const [authUsername, authPassword] = atob(base64Credentials).split(":");

  if (authUsername === username && authPassword === password) {
    return NextResponse.next();
  }

  return new Response("Unauthorized", {
    status: 401,
    headers: {
      "WWW-Authenticate": 'Basic realm="Secure Area"',
    },
  });
}

export const config = {
  matcher: "/admin",
};
