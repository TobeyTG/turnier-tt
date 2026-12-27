import { MutationCache, QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { errorMessage } from "./utils/errorMessage";

export const queryClient = new QueryClient({
  defaultOptions: {
    // The backend runs on this computer or in the hall's network. By default, everything would wait
    // silently for the internet once the connection drops.
    queries: {
      staleTime: Infinity,
      retry: false,
      networkMode: "always",
      // "always" turns this off. It loads what failed while the main computer was out of reach.
      refetchOnReconnect: true,
    },
    mutations: { networkMode: "always" },
  },
  mutationCache: new MutationCache({
    onError: (error, _variables, _result, mutation) => {
      if (!mutation.meta?.shownAtField) toast.error(errorMessage(error));
    },
  }),
});
