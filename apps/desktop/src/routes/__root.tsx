import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, Link, Outlet } from "@tanstack/react-router";
import { Toaster } from "sonner";
import { ConfirmHost } from "@/components/ConfirmHost";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: () => (
    <>
      <Outlet />
      <Toaster position="top-center" richColors />
      <ConfirmHost />
    </>
  ),
  notFoundComponent: () => (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>Nicht gefunden</EmptyTitle>
        <EmptyDescription>Diese Seite oder dieser Eintrag existiert nicht (mehr).</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button render={<Link to="/" />}>Zur Übersicht</Button>
      </EmptyContent>
    </Empty>
  ),
});
