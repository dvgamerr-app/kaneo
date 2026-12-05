import type { WorkspaceWikiEntry } from "@/fetchers/wiki/workspace";

export type ChildrenPlacement = "top" | "bottom" | "left" | "right";
export type ChildrenSort = "manual" | "updated" | "title";

export const childrenPlacements: ChildrenPlacement[] = [
  "top",
  "bottom",
  "left",
  "right",
];
export const childrenSorts: ChildrenSort[] = ["manual", "updated", "title"];

// The tree already arrives in manual order, so "manual" keeps the input as is.
export function sortChildren(
  entries: WorkspaceWikiEntry[],
  sort: ChildrenSort,
): WorkspaceWikiEntry[] {
  if (sort === "updated")
    return [...entries].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  if (sort === "title")
    return [...entries].sort((a, b) =>
      a.title.localeCompare(b.title, undefined, { sensitivity: "base" }),
    );
  return entries;
}

// The edge nearest to a point inside a box; used to pick where a dragged list lands.
export function nearestPlacement(
  x: number,
  y: number,
  box: { left: number; top: number; width: number; height: number },
): ChildrenPlacement {
  const nx = box.width > 0 ? (x - box.left) / box.width : 0.5;
  const ny = box.height > 0 ? (y - box.top) / box.height : 0.5;
  const distances: [ChildrenPlacement, number][] = [
    ["left", nx],
    ["right", 1 - nx],
    ["top", ny],
    ["bottom", 1 - ny],
  ];
  return distances.reduce((best, next) => (next[1] < best[1] ? next : best))[0];
}
