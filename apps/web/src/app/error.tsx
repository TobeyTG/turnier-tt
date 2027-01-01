"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect } from "react";
import { PageHeader } from "@/components/Page";
import { button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { reset: () => void }) {
  const queryClient = useQueryClient();
  // A failed query is not asked again when its page opens again, unless it is forgotten.
  const forget = useCallback(
    () => queryClient.removeQueries({ predicate: ({ state }) => state.status === "error" && state.data === undefined }),
    [queryClient],
  );
  useEffect(forget, [forget]);
  const again = useCallback(() => {
    forget();
    reset();
  }, [forget, reset]);
  useEffect(() => {
    window.addEventListener("live-again", again);
    return () => window.removeEventListener("live-again", again);
  }, [again]);

  return (
    <>
      <PageHeader title="Keine Verbindung" description="Prüfe dein Internet und versuch es nochmal." />
      <button type="button" className={button()} onClick={again}>
        Nochmal versuchen
      </button>
    </>
  );
}
