import { Hono } from "hono";
import type { ServerWebSocket } from "bun";
import { createBunWebSocket } from "hono/bun";

const app = new Hono();

let webSocketClients = new Set<ServerWebSocket>();
const { upgradeWebSocket, websocket } = createBunWebSocket<ServerWebSocket>();

app.get("/ping", (c) => {
  return c.text("Hello Hono!");
});

function debounce(func: () => void, delay: number) {
  let timeout: ReturnType<typeof setTimeout> | null = null;
  return () => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => {
      func();
      timeout = null;
    }, delay);
  };
}

const debouncedBroadcast = debounce(() => {
  webSocketClients.forEach((ws) => {
    if (ws.readyState === 1) {
      ws.send("refetch");
    }
  });
}, 300);

app.get("/refetch", (c) => {
  debouncedBroadcast();
  return c.text("Refetch message sent to WebSocket clients");
});

app.get(
  "/ws",
  upgradeWebSocket((_) => ({
    onOpen(_, ws) {
      const rawWs = ws.raw as ServerWebSocket;
      webSocketClients.add(rawWs);
    },
    onClose(_, ws) {
      const rawWs = ws.raw as ServerWebSocket;
      webSocketClients.delete(rawWs);
    },
  }))
);

const server = Bun.serve({
  fetch: app.fetch,
  port: 8080,
  websocket,
});

export default app;
