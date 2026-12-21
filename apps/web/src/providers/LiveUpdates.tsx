"use client";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

/** Refetches every query when the server announces new synced data. */
export default function LiveUpdates() {
  const queryClient = useQueryClient();
  useEffect(() => {
    const events = new EventSource("/api/events");
    let reconnect = false;
    // After a lost connection, news may have been missed.
    events.addEventListener("open", () => {
      if (reconnect) void queryClient.invalidateQueries();
      reconnect = true;
    });
    events.addEventListener("message", () => void queryClient.invalidateQueries());
    return () => events.close();
  }, [queryClient]);

  return null;
}
