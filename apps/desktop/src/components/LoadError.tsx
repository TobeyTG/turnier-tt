import { useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useEffect } from "react";
import { events } from "@/bindings";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { errorMessage } from "@/utils/errorMessage";

export function LoadError({ error }: ErrorComponentProps) {
  const router = useRouter();
  // Also comes when the connection to the main computer is back.
  useEffect(() => {
    const unlisten = events.changed.listen(() => void router.invalidate());
    return () => void unlisten.then((stop) => stop());
  }, [router]);
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>Diese Seite konnte nicht geladen werden</EmptyTitle>
        <EmptyDescription>{errorMessage(error)}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button onClick={() => void router.invalidate()}>Erneut versuchen</Button>
      </EmptyContent>
    </Empty>
  );
}
