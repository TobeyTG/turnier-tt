import { useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { errorMessage } from "@/utils/errorMessage";

export function LoadError({ error }: ErrorComponentProps) {
  const router = useRouter();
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
