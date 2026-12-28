import { ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { largest, smallest, zoomed } from "../lib/tableZoom";

interface TableZoomProps {
  width: number | null;
  onChange: (width: number | null) => void;
  /** The width the tables have now, to step on from. */
  shown: number;
}

export function TableZoom({ width, onChange, shown }: TableZoomProps) {
  return (
    <div role="group" aria-label="Größe der Tische" className="flex items-center justify-end gap-1">
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Tische kleiner"
        title="Tische kleiner"
        disabled={width === smallest}
        onClick={() => onChange(zoomed(shown, -1))}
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
        onClick={() => onChange(zoomed(shown, 1))}
      >
        <ZoomIn />
      </Button>
    </div>
  );
}
