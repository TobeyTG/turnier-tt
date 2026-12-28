import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { toast } from "sonner";
import { events } from "@/bindings";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { CommandMenu } from "@/components/layout/CommandMenu";
import { Separator } from "@/components/ui/separator";
import { useAnnounceCalls } from "@/features/hall/hooks/useAnnounceCalls";
import { version } from "@/features/changelog/lib/version";
import { NetworkBadge } from "@/features/settings/components/NetworkSection";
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

function useHostStopped() {
  const navigate = useNavigate();
  useEffect(() => {
    const unlisten = events.hostStopped.listen(({ payload }) => {
      toast.info(`Der Hauptrechner ${payload.host} hat den Netzbetrieb beendet`, {
        description: "Du arbeitest wieder mit den Daten dieses Rechners.",
        duration: 15_000,
      });
      // What was typed belongs to the main computer's tournament and cannot be saved any more.
      void navigate({ to: "/", ignoreBlocker: true });
    });
    return () => void unlisten.then((stop) => stop());
  }, [navigate]);
}

function AppLayout() {
  useUpdateNotice();
  useHostStopped();
  useAnnounceCalls();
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
