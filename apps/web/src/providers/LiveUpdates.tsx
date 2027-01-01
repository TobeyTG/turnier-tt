"use client";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** Loads everything again when new results arrive, and says whether they still do. */
export default function LiveUpdates() {
  const queryClient = useQueryClient();
  const [live, setLive] = useState(true);
  useEffect(() => {
    let events: EventSource;
    let timer: ReturnType<typeof setTimeout>;
    let lost = false;
    const connect = () => {
      events = new EventSource("/api/events");
      events.addEventListener("open", () => {
        setLive(true);
        if (lost) {
          // News may have been missed.
          void queryClient.invalidateQueries();
          window.dispatchEvent(new Event("live-again"));
        }
        lost = false;
      });
      events.addEventListener("message", () => void queryClient.invalidateQueries());
      events.addEventListener("error", () => {
        setLive(false);
        lost = true;
        // The browser connects again by itself, but not after an answer like the proxy's 502 during an update.
        if (events.readyState === EventSource.CLOSED) timer = setTimeout(connect, 5000);
      });
    };
    connect();
    return () => {
      clearTimeout(timer);
      events.close();
    };
  }, [queryClient]);

  return (
    <span role="status" className="flex items-center gap-2 text-sm font-medium">
      <span
        className={cn(
          "size-2 rounded-full",
          live ? "animate-pulse bg-logo-green motion-reduce:animate-none" : "bg-on-table-muted/50",
        )}
        aria-hidden="true"
      />
      {live ? "Ergebnisse live" : "Keine Verbindung"}
    </span>
  );
}
