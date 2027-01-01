"use client";

import { QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { unstable_isUnrecognizedActionError } from "next/navigation";
import { useState } from "react";

function ReactQueryProvider({ children }: React.PropsWithChildren) {
  const [client] = useState(
    () =>
      new QueryClient({
        queryCache: new QueryCache({
          // After an update the server no longer knows the calls of a page opened before it.
          onError: (error) => {
            if (unstable_isUnrecognizedActionError(error)) location.reload();
          },
        }),
        defaultOptions: {
          queries: {
            // Without data there is nothing to show: app/error.tsx says so. Otherwise the last state stays.
            // What the page can do without turns this off.
            throwOnError: (_, query) => query.state.data === undefined,
            // Offline, a query would wait without an end and look like an empty answer.
            networkMode: "always",
            refetchOnReconnect: true,
          },
          mutations: { networkMode: "always" },
        },
      }),
  );

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

export default ReactQueryProvider;
