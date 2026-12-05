export type PickerSection<T> = { key: string; label: string; items: T[] };

export type PickerRow<T> =
  | { kind: "header"; key: string; label: string }
  | { kind: "cells"; key: string; items: T[] };

export const pickerColumns = 12;

// Flattens sections into fixed-width rows so a virtualizer can window them.
export function buildPickerRows<T>(
  sections: PickerSection<T>[],
  columns = pickerColumns,
): PickerRow<T>[] {
  const rows: PickerRow<T>[] = [];
  for (const section of sections) {
    if (!section.items.length) continue;
    rows.push({
      kind: "header",
      key: `h:${section.key}`,
      label: section.label,
    });
    for (let start = 0; start < section.items.length; start += columns)
      rows.push({
        kind: "cells",
        key: `r:${section.key}:${start}`,
        items: section.items.slice(start, start + columns),
      });
  }
  return rows;
}
