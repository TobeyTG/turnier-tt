import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import { toast } from "sonner";
import { commands, events } from "./bindings";
import { LoadError } from "./components/LoadError";
import { Skeleton } from "./components/ui/skeleton";
import { networkQuery } from "./queries";
import { queryClient } from "./queryClient";
import { routeTree } from "./routeTree.gen";
import { debounce } from "./utils/debounce";
import { errorMessage } from "./utils/errorMessage";
import "./styles/index.css";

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

const reload = async () => {
  // Whose data it is comes first: matches of another computer must not pass for new calls of the last one.
  await queryClient.invalidateQueries(networkQuery);
  await queryClient.invalidateQueries();
};
void events.changed.listen(debounce(reload, 50));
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
