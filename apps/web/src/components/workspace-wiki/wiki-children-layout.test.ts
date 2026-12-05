import { describe, expect, it } from "vite-plus/test";
import type { WorkspaceWikiEntry } from "@/fetchers/wiki/workspace";
import { nearestPlacement, sortChildren } from "./wiki-children-layout";

const entry = (id: string, title: string, updatedAt: string) =>
  ({ id, title, updatedAt }) as WorkspaceWikiEntry;
const entries = [
  entry("1", "banana", "2026-01-01T00:00:00Z"),
  entry("2", "Apple", "2026-03-01T00:00:00Z"),
  entry("3", "cherry", "2026-02-01T00:00:00Z"),
];

describe("sortChildren", () => {
  it("keeps manual order and does not mutate", () => {
    expect(sortChildren(entries, "manual").map((e) => e.id)).toEqual([
      "1",
      "2",
      "3",
    ]);
  });
  it("sorts by most recent update", () => {
    expect(sortChildren(entries, "updated").map((e) => e.id)).toEqual([
      "2",
      "3",
      "1",
    ]);
  });
  it("sorts by title ignoring case", () => {
    expect(sortChildren(entries, "title").map((e) => e.id)).toEqual([
      "2",
      "1",
      "3",
    ]);
  });
});

describe("nearestPlacement", () => {
  const box = { left: 0, top: 0, width: 100, height: 100 };
  it("picks the closest edge", () => {
    expect(nearestPlacement(5, 50, box)).toBe("left");
    expect(nearestPlacement(95, 50, box)).toBe("right");
    expect(nearestPlacement(50, 5, box)).toBe("top");
    expect(nearestPlacement(50, 95, box)).toBe("bottom");
  });
});
