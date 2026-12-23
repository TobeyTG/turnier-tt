import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

/** Fills a screen with its number, to tell which one is which. */
export const Route = createFileRoute("/screen")({
  validateSearch: z.object({ number: z.coerce.number() }),
  component: ScreenNumber,
});

function ScreenNumber() {
  const { number } = Route.useSearch();
  return (
    <div className="grid h-screen cursor-none place-items-center bg-primary font-heading text-[60vh] leading-none font-semibold text-primary-foreground">
      {number}
    </div>
  );
}
