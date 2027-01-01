# 0008: Server-sent events instead of the ws service

Status: accepted, 2026-12-21. Supersedes the `apps/ws` part of [0007](0007-monorepo.md).

## Context

Open pages of Turnier-TT Live refetch when new results arrive. A separate Bun service (`apps/ws`) held the
browsers' WebSockets; the web app pinged it after every sync. That meant a second container, a second image, a
socket URL baked into the web build, and a reverse-proxy route for `/ws`. The messages only go one way, from server
to browser, and carry nothing but "refetch".

## Decision

The web app streams `GET /api/events` as server-sent events. The sync and delete routes call `notifyClients()`
(`src/backend/live.ts`), which sends one `refetch` per burst within 300 ms. Browsers use `EventSource`, which
reconnects by itself except after an error answer such as a 502; then the page connects again after five seconds.
After a reconnect they refetch in case they missed news.

## Consequences

- One container and one image less; no build-time URL; same origin, so no CORS or proxy route.
- The listeners live in the web process: the live site must run as one process. Scaling out would need a shared
  channel (for example Postgres `LISTEN/NOTIFY`).
- Proxies must not buffer the stream; the response sends `X-Accel-Buffering: no` for nginx and a comment every
  25 seconds against idle timeouts.
