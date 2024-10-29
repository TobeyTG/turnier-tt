import { Hono } from "hono";
const app = new Hono();

let webSocketClients = new Set<WebSocket>();

app.get("/refetch", (c) => {
  console.log(webSocketClients);
  webSocketClients.forEach((ws) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send("refetch");
    }
  });
  return c.text("Refetch message sent to WebSocket clients");
});

app.get("/", (c) => {
  return c.text("Hello Hono!");
});

const server = Bun.serve({
  port: 8080,
  fetch(req, server) {
    if (server.upgrade(req)) {
      return;
    }
    return new Response("Upgrade failed :(", { status: 500 });
  },
  websocket: {
    async message(ws, message) {
      console.log("Message was received from server:", message);
      ws.send("I received your message");
    },
    open(ws) {
      console.log("Connection opened");
      webSocketClients.add(ws as unknown as WebSocket);
    },
    close(ws, code, message) {
      console.log("Connection closed");
    },
    drain(ws) {},
  },
});
export default app;
