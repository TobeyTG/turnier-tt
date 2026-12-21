<img src="public/logo-live.svg" alt="Turnier-TT Live" width="240" />

# Turnier-TT Live

The public results site. The desktop app pushes every change to it; spectators see tournaments, divisions,
players, group tables and the KO bracket, and their pages refresh by themselves when new results arrive.

Runs at [turnier-tt.tobeytg.de](https://turnier-tt.tobeytg.de/).

## Stack

Next.js 16 (App Router, React Compiler, standalone output), React 19, TanStack Query, Drizzle ORM on
PostgreSQL, Tailwind 4. Styled like the desktop app: its light theme, Figtree and Bricolage Grotesque.

## Development

From the repository root:

```sh
docker compose up -d                 # PostgreSQL
cp apps/web/.env.example apps/web/.env
bun run --cwd apps/web db:push       # apply src/db/schema.ts to the database
bun run dev                          # web on http://localhost:3001 and ws on :8080
```

| Variable                     | Used for                                                                   |
| ---------------------------- | -------------------------------------------------------------------------- |
| `DATABASE_URL`               | PostgreSQL connection string                                               |
| `WEBSOCKET_REST_URL`         | Base URL of [apps/ws](../ws); pinged after every sync                      |
| `NEXT_PUBLIC_WEBSOCKET_URL`  | Socket browsers connect to, e.g. `wss://…/ws`. Inlined at **build** time   |
| `LIVE_SYNC_TOKEN`            | Secret the desktop app must send as Bearer token. Unset refuses every sync |
| `INTERN_AUTH_USER` / `_PASS` | Basic auth for `/admin`. Unset means `/admin` stays locked                 |

`bun run --cwd apps/web db:studio` opens Drizzle Studio on the same database.

## How data gets here

```
POST /api/sync     { tournament, event: { method, destination_table, data } }   one outbox event from the desktop app
POST /api/delete   { id }                                                       remove a tournament and everything in it
```

`src/db/service.ts` applies each event to PostgreSQL, ids are namespaced by tournament, then pings the ws service
so open pages refetch. A failed ping never fails the sync.

Both endpoints answer 401 unless the request carries `Authorization: Bearer $LIVE_SYNC_TOKEN`. The admin page's
"delete all data" server function checks the `/admin` login itself, because Next.js makes server functions
callable from any page.

```
src/
  app/          routes: /, /tournament/[slug], /division/[slug]/{players,groups,ko}, /admin, /api/*
  backend/      server functions the pages query
  components/   page components and ui/
  db/           Drizzle schema and the sync event handler
  proxy.ts      basic auth for /admin
```

## Deployment

Release tags publish `ghcr.io/tobeytg/turnier-tt-web` (see the root [README](../../README.md#releases)). The
image listens on port 3005 and needs the variables above at runtime, except `NEXT_PUBLIC_WEBSOCKET_URL`, which
comes from the GitHub variable of the same name at build time.

```sh
docker compose --profile stack up --build   # the whole live stack from a checkout, on :3005
```
