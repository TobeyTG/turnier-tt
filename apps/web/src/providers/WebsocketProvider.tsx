"use client";
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

export default function WebsocketProvider() {
  const queryClient = useQueryClient();
  useEffect(() => {
    console.log("connecting");
    const ws = new WebSocket(process.env.NEXT_PUBLIC_WEBSOCKET_URL as string);

    ws.onopen = () => {
      console.log("connected");
    };

    ws.onmessage = (message) => {
      if (message.data === "refetch") {
        console.log("refetching");  
        queryClient.invalidateQueries();
      }
    };

    ws.onclose = () => {
      console.log("disconnected");
    };

    return () => {
      ws.close();
    };
  }, [queryClient]);

  return undefined;
}
