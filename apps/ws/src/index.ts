const port = Number(process.env.PORT ?? 8080);
const topic = "refetch";

let pending: ReturnType<typeof setTimeout> | undefined;

const server = Bun.serve({
  port,
  routes: {
    "/health": new Response("ok"),
    // Called by the web app after every sync; bursts of events end in one refetch.
    "/refetch": () => {
      clearTimeout(pending);
      pending = setTimeout(() => server.publish(topic, topic), 300);
      return new Response(null, { status: 202 });
    },
    "/ws": (req, server) =>
      server.upgrade(req, { data: undefined }) ? undefined : new Response("Expected a WebSocket", { status: 426 }),
  },
  fetch: () => new Response("Not found", { status: 404 }),
  websocket: {
    open(ws) {
      ws.subscribe(topic);
    },
    message: () => {},
  },
});

console.log(`ws listening on :${server.port}`);

// As PID 1 in a container, Bun has no default signal handlers.
process.on("SIGTERM", () => {
  server.stop();
  process.exit(0);
});
