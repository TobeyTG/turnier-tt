import type { Sheet } from "@/bindings";

const MM_PER_POINT = 25.4 / 72;

/** A sheet as Rust lays it out for the printer, in its real size. Its lengths count from the bottom left corner. */
export function SheetDrawing({ sheet }: { sheet: Sheet }) {
  return (
    <svg
      viewBox={`0 0 ${sheet.width} ${sheet.height}`}
      style={{ width: `${sheet.width}mm`, height: `${sheet.height}mm` }}
      fontFamily="Arial, 'Liberation Sans', Helvetica, sans-serif"
      stroke="none"
      fill="black"
    >
      {sheet.elements.map((element, index) => {
        switch (element.kind) {
          case "text":
            return (
              <text
                key={index}
                x={element.x}
                y={sheet.height - element.y}
                fontSize={element.size * MM_PER_POINT}
                fontWeight={element.weight}
              >
                {element.text}
              </text>
            );
          case "rect":
            return (
              <rect
                key={index}
                x={element.x}
                y={sheet.height - element.y - element.height}
                width={element.width}
                height={element.height}
                fill="none"
                stroke="black"
                strokeWidth={element.stroke * MM_PER_POINT}
              />
            );
          case "line":
            return (
              <line
                key={index}
                x1={element.x}
                x2={element.x + element.width}
                y1={sheet.height - element.y}
                y2={sheet.height - element.y}
                stroke="black"
                strokeWidth={element.stroke * MM_PER_POINT}
              />
            );
        }
      })}
    </svg>
  );
}
