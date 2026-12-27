import type { RefObject } from "react";
import { ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { largest, smallest, zoomed } from "../lib/tableZoom";

interface TableZoomProps {
  width: number | null;
  onChange: (width: number | null) => void;
  /** Holds the tables, to step on from the size that fitting gave them. */
  grid: RefObject<HTMLDivElement | null>;
}

export function TableZoom({ width, onChange, grid }: TableZoomProps) {
  const step = (direction: 1 | -1) => {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const shown = grid.current?.firstElementChild?.getBoundingClientRect().width;
    if (shown) onChange(zoomed(width ?? shown / rem, direction));
  };
  return (
    <div role="group" aria-label="Größe der Tische" className="flex items-center justify-end gap-1">
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Tische kleiner"
        title="Tische kleiner"
        disabled={width === smallest}
        onClick={() => step(-1)}
      >
        <ZoomOut />
      </Button>
      <Button variant="ghost" size="sm" disabled={width === null} onClick={() => onChange(null)}>
        Einpassen
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Tische größer"
        title="Tische größer"
        disabled={width === largest}
        onClick={() => step(1)}
      >
        <ZoomIn />
      </Button>
    </div>
  );
}
