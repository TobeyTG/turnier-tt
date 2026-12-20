# Turnier-TT Live WebSocket

Tells every open [Turnier-TT Live](../web) page when new data arrived, so it refetches. One file on `Bun.serve`,
no dependencies.

| Route          | What it does                                                                     |
| -------------- | -------------------------------------------------------------------------------- |
| `GET /ws`      | WebSocket. Clients receive the message `refetch`                                 |
| `GET /refetch` | Called by the web app after a sync. Bursts within 300 ms send a single `refetch` |
| `GET /health`  | `ok`                                                                             |

```sh
bun run --cwd apps/ws dev    # hot reload on :8080
```

`PORT` changes the port (default 8080). Release tags publish `ghcr.io/tobeytg/turnier-tt-ws`.
