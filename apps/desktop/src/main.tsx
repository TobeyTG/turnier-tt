import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import { toast } from "sonner";
import { commands, events } from "./bindings";
import { LoadError } from "./components/LoadError";
import { Skeleton } from "./components/ui/skeleton";
import { routeTree } from "./routeTree.gen";
import { debounce } from "./utils/debounce";
import { errorMessage } from "./utils/errorMessage";
import "./styles/index.css";

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  mutationCache: new MutationCache({ onError: (error) => toast.error(errorMessage(error)) }),
});

/** Only a new page touches scroll; opening a dialog or filter (search params) keeps the position. */
let lastPathname = "";

const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: "intent",
  // Gives every route its own Suspense boundary; without it a page that is still loading blanks the whole window.
  defaultPendingComponent: () => <Skeleton className="h-48" />,
  defaultErrorComponent: LoadError,
  defaultPreloadStaleTime: 0,
  scrollRestoration: ({ location }) => {
    const pageChanged = location.pathname !== lastPathname;
    lastPathname = location.pathname;
    return pageChanged;
  },
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
  interface StaticDataRouteOption {
    title?: string;
  }
}

void events.changed.listen(debounce(() => queryClient.invalidateQueries(), 50));
window.addEventListener("unhandledrejection", (event) => toast.error(errorMessage(event.reason)));

const ready = () => void commands.closeSplashscreen(document.documentElement.classList.contains("dark"));
const unsubscribe = router.subscribe("onRendered", () => {
  unsubscribe();
  clearTimeout(tooLong);
  ready();
});
// Shows the window even if the first page hangs.
const tooLong = setTimeout(ready, 5000);

if (import.meta.env.PROD) document.addEventListener("contextmenu", (event) => event.preventDefault());

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
