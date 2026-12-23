import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

interface FitProps {
  children: ReactNode;
  /** How far content smaller than the space may grow into it. */
  max: number;
  /** `fill` spans the whole width at any scale; `natural` is as wide as it needs and stands in the middle. */
  width: "fill" | "natural";
}

/** Scales its content so that all of it is visible and little space stays empty. */
export function Fit({ children, max, width }: FitProps) {
  const space = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const natural = width === "natural";
  useLayoutEffect(() => {
    const [outer, inner] = [space.current!, content.current!];
    const measure = () => {
      const across = natural ? outer.clientWidth / inner.offsetWidth : Infinity;
      const next = Math.min(max, across, outer.clientHeight / inner.offsetHeight) || 1;
      // Narrower content can be taller, which must not set off an endless back and forth.
      setScale((current) => (Math.abs(next - current) < 0.01 ? current : next));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(outer);
    observer.observe(inner);
    measure();
    return () => observer.disconnect();
  }, [max, natural]);
  return (
    <div ref={space} className="relative min-h-0 flex-1">
      <div
        ref={content}
        className="absolute left-1/2"
        style={{
          width: natural ? "max-content" : `${100 / Math.max(1, scale)}%`,
          top: natural ? "50%" : 0,
          transformOrigin: "top left",
          transform: `scale(${scale}) translate(-50%, ${natural ? "-50%" : "0"})`,
        }}
      >
        {children}
      </div>
    </div>
  );
}
