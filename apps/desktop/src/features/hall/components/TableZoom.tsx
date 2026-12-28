import { ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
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
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Tische kleiner"
              disabled={width === smallest}
              onClick={() => onChange(zoomed(shown, -1))}
            />
          }
        >
          <ZoomOut />
        </TooltipTrigger>
        <TooltipContent>Tische kleiner</TooltipContent>
      </Tooltip>
      <Button variant="ghost" size="sm" disabled={width === null} onClick={() => onChange(null)}>
        Einpassen
      </Button>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Tische größer"
              disabled={width === largest}
              onClick={() => onChange(zoomed(shown, 1))}
            />
          }
        >
          <ZoomIn />
        </TooltipTrigger>
        <TooltipContent>Tische größer</TooltipContent>
      </Tooltip>
    </div>
  );
}
