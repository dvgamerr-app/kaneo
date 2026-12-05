import { type ReactNode, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import {
  type ChildrenPlacement,
  nearestPlacement,
} from "./wiki-children-layout";

const frameClass: Record<ChildrenPlacement, string> = {
  top: "flex flex-col gap-4 pt-4",
  bottom: "flex flex-col gap-2 pt-4",
  left: "flex flex-col gap-4 pt-4 md:grid md:grid-cols-[3fr_7fr] md:gap-8",
  right: "flex flex-col gap-4 pt-4 md:grid md:grid-cols-[7fr_3fr] md:gap-8",
};
const dropLine: Record<ChildrenPlacement, string> = {
  top: "inset-x-0 top-0 h-1",
  bottom: "inset-x-0 bottom-0 h-1",
  left: "inset-y-0 left-0 w-1",
  right: "inset-y-0 right-0 w-1",
};

// Lays the children list out around the page content (30/70 on the sides) and
// turns a drag of the list into a new placement by the nearest edge.
export function WikiChildrenFrame({
  placement,
  onPlace,
  renderBlock,
  children,
}: {
  placement: ChildrenPlacement;
  onPlace: (placement: ChildrenPlacement) => void;
  renderBlock?: (drag: {
    onDragStart: () => void;
    onDragEnd: () => void;
  }) => ReactNode;
  children: ReactNode;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const [over, setOver] = useState<ChildrenPlacement | null>(null);
  const before = placement === "top" || placement === "left";
  const content = (
    <div key="content" className="min-w-0">
      {children}
    </div>
  );
  const block = (
    <div key="block" className={cn(dragging && "opacity-60")}>
      {renderBlock?.({
        onDragStart: () => setDragging(true),
        onDragEnd: () => {
          setDragging(false);
          setOver(null);
        },
      })}
    </div>
  );

  return (
    <div
      ref={frame}
      className={cn("relative", frameClass[placement])}
      onDragOver={(event) => {
        if (!dragging || !frame.current) return;
        event.preventDefault();
        setOver(
          nearestPlacement(
            event.clientX,
            event.clientY,
            frame.current.getBoundingClientRect(),
          ),
        );
      }}
      onDrop={(event) => {
        if (!dragging) return;
        event.preventDefault();
        if (over && over !== placement) onPlace(over);
        setDragging(false);
        setOver(null);
      }}
    >
      {!renderBlock ? content : before ? [block, content] : [content, block]}
      {dragging && over && (
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute rounded bg-primary/60",
            dropLine[over],
          )}
        />
      )}
    </div>
  );
}
