import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { toast } from "sonner";
import { events } from "@/bindings";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { CommandMenu } from "@/components/layout/CommandMenu";
import { Separator } from "@/components/ui/separator";
import { version } from "@/features/changelog/version";
import { NetworkBadge } from "@/features/settings/NetworkCard";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { divisionsQuery, networkQuery, openMatchesQuery, tournamentQuery } from "@/queries";

export const Route = createFileRoute("/_app")({
  loader: ({ context: { queryClient } }) =>
    Promise.all([
      queryClient.query(tournamentQuery),
      queryClient.query(divisionsQuery),
      queryClient.query(openMatchesQuery),
      queryClient.query(networkQuery),
    ]),
  component: AppLayout,
});

/** After an update, point once to what is new. A fresh install only remembers the version. */
function useUpdateNotice() {
  const navigate = useNavigate();
  useEffect(() => {
    const seen = localStorage.getItem("seen-version");
    localStorage.setItem("seen-version", version);
    if (seen && seen !== version)
      toast.info(`Turnier-TT ${version} ist installiert`, {
        action: { label: "Was ist neu?", onClick: () => navigate({ to: "/changelog" }) },
        duration: 15_000,
      });
  }, [navigate]);
}

/** The host switched the network mode off: back to this computer's own tournament, from the start. */
function useHostStopped() {
  const navigate = useNavigate();
  useEffect(() => {
    const unlisten = events.hostStopped.listen(({ payload }) => {
      toast.info(`Der Hauptrechner ${payload.host} hat den Netzbetrieb beendet`, {
        description: "Du arbeitest wieder mit den Daten dieses Rechners.",
        duration: 15_000,
      });
      void navigate({ to: "/" });
    });
    return () => void unlisten.then((stop) => stop());
  }, [navigate]);
}

function AppLayout() {
  useUpdateNotice();
  useHostStopped();
  return (
    <TooltipProvider>
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset className="min-w-0">
          <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background px-4">
            <SidebarTrigger className="-ml-1" />
            <Separator orientation="vertical" className="mr-2 h-4" />
            <Breadcrumbs />
            <div className="ml-auto flex items-center gap-4">
              <NetworkBadge />
              <CommandMenu />
            </div>
          </header>
          <main className="flex min-h-0 flex-1 flex-col p-6">
            <Outlet />
          </main>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
