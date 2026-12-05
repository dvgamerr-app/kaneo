import { describe, expect, it } from "vite-plus/test";
import { buildPickerRows } from "./wiki-icon-rows";

describe("buildPickerRows", () => {
  it("emits a header then rows of at most `columns` items", () => {
    const rows = buildPickerRows(
      [{ key: "a", label: "A", items: [1, 2, 3, 4, 5] }],
      2,
    );
    expect(rows.map((row) => row.kind)).toEqual([
      "header",
      "cells",
      "cells",
      "cells",
    ]);
    expect(rows[3]).toMatchObject({ items: [5] });
  });

  it("skips empty sections", () => {
    expect(buildPickerRows([{ key: "a", label: "A", items: [] }])).toEqual([]);
  });
});
