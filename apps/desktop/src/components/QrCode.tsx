import { renderSVG } from "uqr";
import { cn } from "@/utils/cn";

export function QrCode({ text, className }: { text: string; className?: string }) {
  return (
    <div
      role="img"
      aria-label="QR-Code"
      className={cn("[&>svg]:h-auto [&>svg]:w-full", className)}
      dangerouslySetInnerHTML={{ __html: renderSVG(text, { border: 0 }) }}
    />
  );
}
