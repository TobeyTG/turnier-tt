import { useEffect, useRef } from "react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useStored } from "@/hooks/useStored";
import { networkQuery, openMatchesQuery } from "@/queries";
import { announce } from "../lib/announce";
import { followCalls, type Seen } from "../lib/newCalls";
import { useCanAnnounce } from "./useCanAnnounce";

/** The switch „Ansagen“ of this computer. */
export const useAnnouncing = () => useStored("announce-calls");

/** Reads out every new call while „Ansagen“ is on, on any page and from any computer. */
export function useAnnounceCalls() {
  const queryClient = useQueryClient();
  const { data: open, dataUpdatedAt: updatedAt } = useSuspenseQuery(openMatchesQuery);
  const { data: network } = useSuspenseQuery(networkQuery);
  const [announcing] = useAnnouncing();
  const on = useCanAnnounce() && !!announcing;
  const ownData = !network.host;
  const source = `${network.host} ${network.connected}`;
  const last = useRef<Seen>({ source, updatedAt, open });

  useEffect(() => {
    const { seen, calls } = followCalls(last.current, { source, updatedAt, open, ownData });
    const sourceChanged = seen.source !== last.current.source;
    last.current = seen;
    if (sourceChanged) void queryClient.refetchQueries(openMatchesQuery);
    if (on) for (const call of calls) announce(call, call.match.table_name!);
  }, [source, updatedAt, open, ownData, on, queryClient]);
}
