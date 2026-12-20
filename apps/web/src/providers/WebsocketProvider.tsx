"use client";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

/** Refetches every query when the ws service announces new synced data. */
export default function WebsocketProvider() {
  const queryClient = useQueryClient();
  useEffect(() => {
    const ws = new WebSocket(process.env.NEXT_PUBLIC_WEBSOCKET_URL as string);
    ws.addEventListener("message", (message) => {
      if (message.data === "refetch") queryClient.invalidateQueries();
    });
    return () => ws.close();
  }, [queryClient]);

  return null;
}
