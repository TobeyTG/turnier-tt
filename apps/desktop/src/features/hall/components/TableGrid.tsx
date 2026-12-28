import { type ReactNode, useRef } from "react";
import { useStored } from "@/hooks/useStored";
import { useRoom } from "../hooks/useRoom";
import { type Layout, tracks } from "../lib/layout";
import { fittedWidth, gaps, parseZoom, spread, tableRatio } from "../lib/tableZoom";
import { TableZoom } from "./TableZoom";

interface TableGridProps {
  /** One per table, in the order of their numbers. */
  cards: ReactNode[];
  /** Undefined as long as nobody arranged the tables. */
  layout: Layout | undefined;
}

export function TableGrid({ cards, layout }: TableGridProps) {
  const grid = useRef<HTMLDivElement>(null);
  const room = useRoom(grid);
  const [storedZoom, setZoom] = useStored("hall-table-width");
  const zoom = parseZoom(storedZoom);
  const chosen = zoom ?? fittedWidth(room, cards.length, layout);
  const size = layout ? chosen : Math.min(chosen, room.width);
  const { columns, width } = spread(size, room, cards.length, layout);
  const height = { "--table-height": `${size * tableRatio}rem` };
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      <TableZoom width={zoom} onChange={(next) => setZoom(next === null ? null : String(next))} shown={size} />
      <div className="-m-1 min-w-0 flex-1 overflow-x-auto p-1">
        {layout ? (
          <div
            ref={grid}
            data-testid="hall-layout"
            className="grid justify-between"
            style={{
              ...height,
              gap: `${gaps.row}rem ${gaps.column}rem`,
              gridTemplateColumns: tracks(
                layout.columns,
                layout.positions.map((p) => p.column),
                `${width}rem`,
                `${gaps.aisle}rem`,
              ),
              gridTemplateRows: tracks(
                layout.rows,
                layout.positions.map((p) => p.row),
                "auto",
                `${gaps.aisle}rem`,
              ),
            }}
          >
            {layout.positions
              .toSorted((a, b) => a.row - b.row || a.column - b.column)
              .map(({ number, column, row }) => (
                <div key={number} className="min-w-0" style={{ gridColumn: column + 1, gridRow: row + 1 }}>
                  {cards[number - 1]}
                </div>
              ))}
          </div>
        ) : (
          <div
            ref={grid}
            data-testid="hall-list"
            className="grid justify-between"
            style={{
              ...height,
              gap: `${gaps.list}rem`,
              gridTemplateColumns: `repeat(${columns}, ${width}rem)`,
            }}
          >
            {cards}
          </div>
        )}
      </div>
    </div>
  );
}
