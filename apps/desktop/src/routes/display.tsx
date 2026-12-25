import { useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { commands } from "@/bindings";
import { contents, newDisplay, type Content } from "@/features/display/lib/displays";
import { useDisplays } from "@/features/display/hooks/useDisplays";
import { DisplayView } from "@/features/display/components/DisplayView";

export const Route = createFileRoute("/display")({
  /** `?id=…` shows a display set up on this computer. Without one, `?interval=20&divisions=1,3&content=ko,tables`. */
  validateSearch: z.object({
    id: z.string().optional(),
    interval: z.coerce.number().int().min(5).optional().catch(undefined),
    divisions: z.coerce.string().optional(),
    content: z.string().optional(),
  }),
  component: Display,
});

function Display() {
  const { id, interval, divisions, content } = Route.useSearch();
  const { displays } = useDisplays();
  const stored = displays.find((d) => d.id === id);

  useEffect(() => {
    if (!id) return;
    const close = (event: KeyboardEvent) => event.key === "Escape" && void commands.closeDisplay(id);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [id]);

  useEffect(() => {
    // Keeps the screen on where the webview can; elsewhere the energy settings decide.
    void navigator.wakeLock?.request("screen").catch(() => {});
  }, []);

  const defaults = newDisplay("", null);
  const config = stored ?? {
    ...defaults,
    interval: interval ?? defaults.interval,
    divisions: divisions?.split(",").map(Number) ?? null,
    content: content?.split(",").filter((c): c is Content => contents.some((known) => known === c)) ?? defaults.content,
  };
  return (
    <div className="h-screen cursor-none">
      <DisplayView config={config} />
    </div>
  );
}
