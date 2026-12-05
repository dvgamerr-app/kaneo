import { describe, expect, it } from "vite-plus/test";
import type { WorkspaceWikiEntry } from "@/fetchers/wiki/workspace";
import { dropZone, moveTarget } from "./wiki-drop";

const entry = (id: string, parentId: string | null = null) =>
  ({ id, parentId }) as WorkspaceWikiEntry;
const [a, b, c] = [entry("a"), entry("b"), entry("c")];

describe("wiki drop targets", () => {
  it("splits a row into top, middle and bottom zones", () => {
    expect(dropZone(2, 28)).toBe("before");
    expect(dropZone(14, 28)).toBe("inside");
    expect(dropZone(26, 28)).toBe("after");
  });

  it("drops above the first row to become the top-most page", () => {
    expect(moveTarget("before", a, [a, b, c], "c")).toEqual({
      parentId: null,
      beforeId: "a",
    });
  });

  it("drops below a row before its next sibling, skipping the dragged page", () => {
    expect(moveTarget("after", a, [a, b, c], "x")).toEqual({
      parentId: null,
      beforeId: "b",
    });
    expect(moveTarget("after", a, [a, b, c], "b")).toEqual({
      parentId: null,
      beforeId: "c",
    });
    expect(moveTarget("after", c, [a, b, c], "a")).toEqual({
      parentId: null,
      beforeId: null,
    });
  });

  it("nests into the middle of a row as its last child", () => {
    expect(moveTarget("inside", b, [a, b, c], "a")).toEqual({
      parentId: "b",
      beforeId: null,
    });
  });

  it("keeps the row's own parent for nested siblings", () => {
    const child = entry("child", "folder");
    expect(moveTarget("before", child, [child], "a")).toEqual({
      parentId: "folder",
      beforeId: "child",
    });
  });
});
