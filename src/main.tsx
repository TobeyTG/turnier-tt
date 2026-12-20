import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/montserrat";
import "@fontsource/open-sans";
import "./styles/index.css";

import { routeTree } from "./routeTree.gen";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import { commands, events } from "./bindings";
import { debounce } from "./utils/debounce";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const router = createRouter({ routeTree });
const queryClient = new QueryClient();
void events.changed.listen(debounce(() => queryClient.invalidateQueries(), 50));
declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

window.addEventListener("DOMContentLoaded", () => {
  setTimeout(() => {
    void commands.closeSplashscreen();
  }, 250);
});

document.addEventListener("contextmenu", (e) => {
  e.preventDefault();
});

const rootElement = document.getElementById("root")!;
if (!rootElement.innerHTML) {
  const root = createRoot(rootElement);
  root.render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </StrictMode>,
  );
}
