import { timingSafeEqual } from "node:crypto";

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** The desktop app sends `Authorization: Bearer $LIVE_SYNC_TOKEN`. No token configured means nobody may sync. */
export function isSyncClient(authorization: string | null) {
  const token = process.env.LIVE_SYNC_TOKEN;
  return !!token && !!authorization && safeEqual(authorization, `Bearer ${token}`);
}

/** Basic auth against INTERN_AUTH_USER/PASS. Unset credentials mean nobody is admin. */
export function isAdmin(authorization: string | null) {
  const user = process.env.INTERN_AUTH_USER;
  const pass = process.env.INTERN_AUTH_PASS;
  return !!user && !!pass && !!authorization && safeEqual(authorization, `Basic ${btoa(`${user}:${pass}`)}`);
}
