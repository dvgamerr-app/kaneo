import { useVirtualizer } from "@tanstack/react-virtual";
import { type ReactNode, useMemo, useRef } from "react";
import {
  buildPickerRows,
  type PickerSection,
  pickerColumns,
} from "./wiki-icon-rows";

const HEADER_HEIGHT = 28;
const ROW_HEIGHT = 32;

// Only the rows in view are mounted, so thousands of emoji/icons stay cheap.
export function WikiIconGrid<T>({
  sections,
  getKey,
  renderCell,
}: {
  sections: PickerSection<T>[];
  getKey: (item: T) => string;
  renderCell: (item: T) => ReactNode;
}) {
  "use no memo";
  const scrollRef = useRef<HTMLDivElement>(null);
  const rows = useMemo(() => buildPickerRows(sections), [sections]);
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: (index) =>
      rows[index]?.kind === "header" ? HEADER_HEIGHT : ROW_HEIGHT,
    getItemKey: (index) => rows[index]?.key ?? index,
    overscan: 6,
  });

  return (
    <div ref={scrollRef} className="h-72 overflow-y-auto px-2 pb-2">
      <div
        className="relative w-full"
        style={{ height: virtualizer.getTotalSize() }}
      >
        {virtualizer.getVirtualItems().map((virtualRow) => {
          const row = rows[virtualRow.index];
          if (!row) return null;
          return (
            <div
              key={virtualRow.key}
              className="absolute inset-x-0 top-0"
              style={{
                height: virtualRow.size,
                transform: `translateY(${virtualRow.start}px)`,
              }}
            >
              {row.kind === "header" ? (
                <h3 className="px-1 pt-2 text-xs font-medium text-muted-foreground capitalize">
                  {row.label}
                </h3>
              ) : (
                <div
                  className="grid"
                  style={{
                    gridTemplateColumns: `repeat(${pickerColumns}, minmax(0, 1fr))`,
                  }}
                >
                  {row.items.map((item) => (
                    <div key={getKey(item)}>{renderCell(item)}</div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
