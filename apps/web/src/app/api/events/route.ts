import { subscribe } from "@/backend/live";

export const dynamic = "force-dynamic";

const noop = () => {};

/** Server-sent events: `refetch` whenever new results arrived. */
export function GET(request: Request) {
  const encoder = new TextEncoder();
  let stop = noop;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (text: string) => {
        try {
          controller.enqueue(encoder.encode(text));
        } catch {
          stop();
        }
      };
      const unsubscribe = subscribe(() => send("data: refetch\n\n"));
      // The browser counts as connected only once something has arrived.
      send(": ping\n\n");
      // Proxies close connections that stay silent; a comment every 25 seconds keeps this one open.
      const ping = setInterval(() => send(": ping\n\n"), 25_000);
      stop = () => {
        clearInterval(ping);
        unsubscribe();
      };
      request.signal.addEventListener("abort", stop);
    },
    cancel: () => stop(),
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
