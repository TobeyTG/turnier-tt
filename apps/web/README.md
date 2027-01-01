<img src="public/logo-live.svg" alt="Turnier-TT Live" width="240" />

# Turnier-TT Live

The public results site. The desktop app pushes every change to it; spectators see tournaments, divisions,
players, group tables and the KO bracket, and their pages refresh by themselves when new results arrive.

Runs at [live.turnier-tt.de](https://live.turnier-tt.de/); the product website is [turnier-tt.de](https://turnier-tt.de/).

## Stack

Next.js 16 (App Router, React Compiler, standalone output), React 19, TanStack Query, Drizzle ORM on
PostgreSQL, Tailwind 4. Styled like the desktop app (its light theme, tables and bracket) with the
website's dark green top and footer.

## Development

From the repository root:

```sh
docker compose up -d                 # PostgreSQL
cp apps/web/.env.example apps/web/.env
bun run --cwd apps/web db:push       # apply src/db/schema.ts to the database (development)
bun run --cwd apps/web db:migrate    # the same for production: fails loudly, removes duplicate rows first
bun run dev                          # web on http://localhost:3001
```

| Variable                                         | Used for                                                                                                         |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                   | PostgreSQL connection string                                                                                     |
| `LIVE_SYNC_TOKEN`                                | Optional key the desktop app must send as Bearer token. Unset: every app may sync, up to five tournaments per IP |
| `VAPID_PUBLIC_KEY` / `_PRIVATE_KEY` / `_SUBJECT` | Optional push messages for calls, see [deploy/README.md](../../deploy/README.md). Unset: no push                 |
| `INTERN_AUTH_USER` / `_PASS`                     | Basic auth for `/admin`. Unset means `/admin` stays locked                                                       |

`bun run --cwd apps/web db:studio` opens Drizzle Studio on the same database.

## How data gets here

```
POST /api/sync     { tournament, events: [{ method, destination_table, data }] }   the last change of each row from the desktop app
POST /api/delete   { id }                                                       remove a tournament and everything in it
GET  /api/events                                                                server-sent events: `refetch` after new data
GET  /api/reports?tournament=…                                                  results players confirmed (self-scoring)
DELETE /api/reports { tournament, match_ids }                                   the app took these over
```

`src/db/service.ts` applies each event to PostgreSQL, ids are namespaced by tournament, then `src/backend/live.ts`
tells every open page over `/api/events` to refetch (one message per burst within 300 ms). This needs one server
process; behind nginx the response's `X-Accel-Buffering: no` keeps the stream unbuffered.

Self-scoring: players open `/tournament/[slug]/melden`, enter their PIN (synced into `player_pin`, a table no public
query reads), report the sets, and the opponent confirms with their own PIN. The desktop app polls `/api/reports`
every few seconds and enters each confirmed result. The PIN checks live in `src/backend/report.ts`.

Calls: when a sync brings a match to a table (or to another one), `src/backend/push.ts` sends a Web Push message to
every browser that follows one of its players, partners included, after the results are saved and without waiting.
`public/sw.js` shows it. A call taken back sends nothing. Browsers sign up in `src/components/CallNotice.tsx`, rows live
in `push_subscription`, and `src/instrumentation.ts` deletes those of finished tournaments every hour.

A tournament belongs to the app that synced it first: every request carries that app's secret in `X-Tournament-Secret`, and nobody else can change or delete the tournament. With `LIVE_SYNC_TOKEN` set, requests also need `Authorization: Bearer $LIVE_SYNC_TOKEN`. Rows are validated, and requests, size and rows are limited (`src/backend/access.ts`). The admin page's
"delete all data" server function checks the `/admin` login itself, because Next.js makes server functions
callable from any page.

```
src/
  app/          routes: /, /tournament/[slug], /tournament/[slug]/melden, /division/[slug]/{players,groups,ko}, /admin, /api/*
  backend/      server functions the pages query
  components/   page components and ui/
  db/           Drizzle schema and the sync event handler
  proxy.ts      basic auth for /admin
```

## Deployment

Release tags publish `ghcr.io/tobeytg/turnier-tt-web` (see [Releasing](../../CONTRIBUTING.md#releasing)). The
image listens on port 3005 and needs the variables above at runtime.

```sh
docker compose --profile stack up --build   # the whole live stack from a checkout, on :3005
```
