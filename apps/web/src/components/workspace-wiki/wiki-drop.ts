import type { WorkspaceWikiEntry } from "@/fetchers/wiki/workspace";

export type DropZone = "before" | "inside" | "after";

export function dropZone(offsetY: number, height: number): DropZone {
  const ratio = height > 0 ? offsetY / height : 0.5;
  if (ratio < 0.3) return "before";
  if (ratio > 0.7) return "after";
  return "inside";
}

// `beforeId` null means "last in the destination"; a sibling id means "just before it".
export function moveTarget(
  zone: DropZone,
  page: WorkspaceWikiEntry,
  siblings: WorkspaceWikiEntry[],
  sourceId: string,
): { parentId: string | null; beforeId: string | null } {
  if (zone === "inside") return { parentId: page.id, beforeId: null };
  if (zone === "before") return { parentId: page.parentId, beforeId: page.id };
  const next = siblings
    .slice(siblings.findIndex((sibling) => sibling.id === page.id) + 1)
    .find((sibling) => sibling.id !== sourceId);
  return { parentId: page.parentId, beforeId: next?.id ?? null };
}
